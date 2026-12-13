import { Injectable } from '@nestjs/common';
import { Prisma } from '@dialectiva/db';
import { PrismaService } from '../prisma/prisma.service';
import { ListAppInstallationsDto, ReportAppInstallationDto } from './dto/app-installation.dto';

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AppInstallationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Records (or refreshes) this installation for the signed-in user. The
   * install id is the key: a reinstall is a new row, and signing in as
   * someone else on the same install moves the row to them.
   */
  async report(userId: string, dto: ReportAppInstallationDto) {
    const details = {
      userId,
      platform: dto.platform,
      appVersion: dto.appVersion ?? null,
      buildVersion: dto.buildVersion ?? null,
      osVersion: dto.osVersion ?? null,
      deviceModel: dto.deviceModel ?? null,
    };
    const row = await this.prisma.appInstallation.upsert({
      where: { installationId: dto.installationId },
      create: { installationId: dto.installationId, ...details },
      update: { ...details, lastSeenAt: new Date() },
      select: { id: true, firstSeenAt: true, lastSeenAt: true },
    });
    return row;
  }

  private where(dto: Pick<ListAppInstallationsDto, 'search' | 'platform'>) {
    const where: Prisma.AppInstallationWhereInput = {};
    if (dto.platform) where.platform = dto.platform;
    if (dto.search) {
      const contains = { contains: dto.search, mode: 'insensitive' as const };
      where.user = {
        OR: [{ email: contains }, { firstName: contains }, { lastName: contains }],
      };
    }
    return where;
  }

  async list(dto: ListAppInstallationsDto) {
    const where = this.where(dto);
    const [total, items] = await this.prisma.$transaction([
      this.prisma.appInstallation.count({ where }),
      this.prisma.appInstallation.findMany({
        where,
        orderBy: { lastSeenAt: 'desc' },
        skip: (dto.page - 1) * dto.pageSize,
        take: dto.pageSize,
        include: {
          user: {
            select: { id: true, email: true, firstName: true, lastName: true, status: true },
          },
        },
      }),
    ]);
    return {
      items,
      page: dto.page,
      pageSize: dto.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / dto.pageSize)),
    };
  }

  /** Headline numbers for the admin page. */
  async summary(now: Date = new Date()) {
    const since7 = new Date(now.getTime() - 7 * DAY_MS);
    const since30 = new Date(now.getTime() - 30 * DAY_MS);
    const [installations, users, active7, active30, byPlatform, byVersion] = await Promise.all([
      this.prisma.appInstallation.count(),
      this.prisma.appInstallation.groupBy({ by: ['userId'], _count: { _all: true } }),
      this.prisma.appInstallation.count({ where: { lastSeenAt: { gte: since7 } } }),
      this.prisma.appInstallation.count({ where: { lastSeenAt: { gte: since30 } } }),
      this.prisma.appInstallation.groupBy({ by: ['platform'], _count: { _all: true } }),
      this.prisma.appInstallation.groupBy({
        by: ['appVersion'],
        _count: { _all: true },
        orderBy: { _count: { appVersion: 'desc' } },
        take: 8,
      }),
    ]);
    return {
      installations,
      users: users.length,
      active7Days: active7,
      active30Days: active30,
      byPlatform: byPlatform.map((row) => ({ platform: row.platform, count: row._count._all })),
      byVersion: byVersion.map((row) => ({
        appVersion: row.appVersion ?? 'unknown',
        count: row._count._all,
      })),
    };
  }
}
