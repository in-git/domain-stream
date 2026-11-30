-- 访客 IP 归属地升级：已有数据库执行本脚本，全新安装无需执行（snowy_mysql.sql 已含新列）
ALTER TABLE `biz_visitor_event`
    ADD COLUMN `REGION` varchar(100) NULL DEFAULT NULL COMMENT 'IP归属地展示文案（入库时解析）' AFTER `IP`,
    ADD COLUMN `PROXY_FLAG` varchar(10) NULL DEFAULT 'NO' COMMENT '是否代理/VPN/机房出口：YES/NO' AFTER `REGION`;
