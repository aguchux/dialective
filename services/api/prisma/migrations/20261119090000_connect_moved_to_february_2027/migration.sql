-- Dialect Library Connect moved from October 2026 to February 2027.
--
-- Data-only: rewrites the admin-entered Connect hero copy and any DYK
-- notice text that still says "October 2026". No schema change.
--
-- connectEventYear is deliberately NOT touched. It is the eventKey suffix
-- (connect-2026) that every existing registration and speaker application
-- is stored under; flipping it to 2027 would hide all of them and start an
-- empty list. The event is postponed, not a new edition.
--
-- Idempotent: REPLACE on text that no longer contains the old date is a
-- no-op, and the WHERE clauses skip rows that are already updated.
UPDATE "platform_settings"
SET
  "connectHeroDateLabel" = REPLACE(REPLACE("connectHeroDateLabel", 'October 2026', 'February 2027'), 'Oct 2026', 'Feb 2027'),
  "connectHeroTitle"     = REPLACE(REPLACE("connectHeroTitle",     'October 2026', 'February 2027'), 'Oct 2026', 'Feb 2027'),
  "connectHeroSubtitle"  = REPLACE(REPLACE("connectHeroSubtitle",  'October 2026', 'February 2027'), 'Oct 2026', 'Feb 2027')
WHERE "connectHeroDateLabel" ILIKE '%oct% 2026%'
   OR "connectHeroTitle"     ILIKE '%oct% 2026%'
   OR "connectHeroSubtitle"  ILIKE '%oct% 2026%';

UPDATE "DykNotice"
SET "content" = REPLACE(REPLACE("content", 'October 2026', 'February 2027'), 'Oct 2026', 'Feb 2027')
WHERE "content" LIKE '%October 2026%' OR "content" LIKE '%Oct 2026%';
