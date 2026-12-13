-- CreateTable
CREATE TABLE "app_installations" (
    "id" TEXT NOT NULL,
    "installationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" "PushPlatform" NOT NULL,
    "appVersion" TEXT,
    "buildVersion" TEXT,
    "osVersion" TEXT,
    "deviceModel" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_installations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "app_installations_installationId_key" ON "app_installations"("installationId");

-- CreateIndex
CREATE INDEX "app_installations_userId_idx" ON "app_installations"("userId");

-- CreateIndex
CREATE INDEX "app_installations_lastSeenAt_idx" ON "app_installations"("lastSeenAt");

-- AddForeignKey
ALTER TABLE "app_installations" ADD CONSTRAINT "app_installations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
