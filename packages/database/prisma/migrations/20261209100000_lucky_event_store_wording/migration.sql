-- UpdateData
UPDATE "lucky_events"
SET "title" = replace("title", '업체', '스토어'), "rules_text" = replace("rules_text", '업체', '스토어')
WHERE "title" LIKE '%업체%' OR "rules_text" LIKE '%업체%';
