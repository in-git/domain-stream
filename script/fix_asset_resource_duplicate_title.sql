-- =============================================================
-- CMS 素材资源库：修复“网址采集”产生的重名 TITLE
-- -------------------------------------------------------------
-- 背景：
--   采集入库按 SOURCE_KEY（规范化 URL 的 MD5）去重，但 TITLE 由 URL
--   推断得来，且会抹掉 id 中的日期/编号，导致不同资源显示相同名称。
--   本脚本只处理数据库中已存在的重名数据；根因仍需修改后端
--   titleFromAssetUrl() 的命名规则，否则新采集数据仍会重名。
--
-- 注意：
--   1. 执行前请备份 biz_asset_resource 表。
--   2. 只处理 SOURCE='URL' 且未逻辑删除的记录。
--   3. 每组重名保留最早一条原名，其余追加 ID 后缀保证唯一。
--   4. MySQL 8.0+（使用窗口函数）。
-- =============================================================

-- 1. 执行前：查看当前重名情况
SELECT TITLE, COUNT(*) AS duplicate_count
FROM biz_asset_resource
WHERE DELETE_FLAG = 'NOT_DELETE'
  AND SOURCE = 'URL'
  AND TITLE IS NOT NULL
  AND TITLE <> ''
GROUP BY TITLE
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC, TITLE;

-- 2. 修复：给重名记录追加唯一后缀（保留每组最早一条不变）
UPDATE biz_asset_resource ar
JOIN (
    SELECT
        ID,
        ROW_NUMBER() OVER (PARTITION BY TITLE ORDER BY CREATE_TIME, ID) AS rn
    FROM biz_asset_resource
    WHERE DELETE_FLAG = 'NOT_DELETE'
      AND SOURCE = 'URL'
      AND TITLE IS NOT NULL
      AND TITLE <> ''
) dup ON dup.ID = ar.ID
SET ar.TITLE = CONCAT(LEFT(ar.TITLE, 480), '-', RIGHT(ar.ID, 8))
WHERE dup.rn > 1;

-- 3. 执行后：复查是否仍有重名
SELECT TITLE, COUNT(*) AS duplicate_count
FROM biz_asset_resource
WHERE DELETE_FLAG = 'NOT_DELETE'
  AND SOURCE = 'URL'
  AND TITLE IS NOT NULL
  AND TITLE <> ''
GROUP BY TITLE
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC, TITLE;

-- 4. 可选：增加 TITLE 联合唯一索引，防止再次出现重名
--    注意：逻辑删除行仍占用索引，(TITLE, DELETE_FLAG) 允许
--    同一标题同时存在一条未删除和一条已删除记录。
-- ALTER TABLE biz_asset_resource
--     ADD UNIQUE INDEX UK_ASSET_RESOURCE_TITLE (TITLE, DELETE_FLAG);
