-- 成绩和交卷时的题目快照
CREATE TABLE `attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`title` text NOT NULL,
	`score` integer NOT NULL,
	`details` text NOT NULL,
	`created` integer NOT NULL
);

CREATE INDEX `history` ON `attempts` (`uid`,`created`);

-- 教师对内置内容的修改及新增内容
CREATE TABLE `materials` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`body` text NOT NULL,
	`status` text NOT NULL,
	`editor` text NOT NULL,
	`changed` integer NOT NULL
);


-- 班级申请、审核及成员状态
CREATE TABLE `members` (
	`room` text NOT NULL,
	`uid` text NOT NULL,
	`state` text NOT NULL,
	`changed` integer NOT NULL,
	PRIMARY KEY(`room`, `uid`)
);

CREATE INDEX `my_rooms` ON `members` (`uid`);

-- 本机学习角色与昵称
CREATE TABLE `people` (
	`uid` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`teacher` integer DEFAULT 0 NOT NULL
);


-- 班级与当前有效的班级码
CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`code` text NOT NULL,
	`expires` integer NOT NULL,
	`enabled` integer NOT NULL,
	`created` integer NOT NULL
);

CREATE UNIQUE INDEX `rooms_code_unique` ON `rooms` (`code`);
CREATE INDEX `owned` ON `rooms` (`owner`);

-- 已经学过的知识、案例和情景
CREATE TABLE `studied` (
	`uid` text NOT NULL,
	`item` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`uid`, `item`)
);
