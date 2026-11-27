import { integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import type { AnswerItem, BasicSkill, EnrichSkill, SkillBreakdown } from "@/lib/shared";

/** إعدادات المنصة (رابط Google Sheets، الشعب، كلمة المرور المشفرة...) */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** وحدات المنهج مع مهاراتها الأساسية (العلاجية) والإثرائية */
export const units = pgTable("units", {
  id: text("id").primaryKey(),
  sortOrder: integer("sort_order").notNull().default(0),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("computer"),
  basicSkills: jsonb("basic_skills").$type<BasicSkill[]>().notNull().default([]),
  enrichSkills: jsonb("enrich_skills").$type<EnrichSkill[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** ربط أولياء الأمور: كود متابعة لكل طالبة يولّده النظام أو تنشئه المعلمة */
export const guardians = pgTable("guardians", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  code: text("code").notNull().unique(),
  studentName: text("student_name").notNull(),
  section: text("section").notNull(),
  status: text("status").notNull().default("active"),
  source: text("source").notNull().default("auto"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** استجابات الطالبات وأعمالهن (كل صف = حدث: قبلي، اختيار مسار، نشاط، مشروع، بعدي) */
export const responses = pgTable("responses", {
  id: serial("id").primaryKey(),
  ref: text("ref").notNull().unique(),
  journeyId: text("journey_id").notNull(),
  studentName: text("student_name").notNull(),
  section: text("section").notNull(),
  unitId: text("unit_id").notNull(),
  unitTitle: text("unit_title").notNull(),
  path: text("path").notNull(),
  stage: text("stage").notNull(),
  skillId: text("skill_id"),
  skillTitle: text("skill_title"),
  answers: jsonb("answers").$type<AnswerItem[]>().notNull().default([]),
  workType: text("work_type"),
  workLink: text("work_link"),
  workDescription: text("work_description"),
  score: integer("score"),
  maxScore: integer("max_score"),
  percent: integer("percent"),
  status: text("status").notNull(),
  breakdown: jsonb("breakdown").$type<SkillBreakdown[]>(),
  recommendedPath: text("recommended_path"),
  prePercent: integer("pre_percent"),
  postPercent: integer("post_percent"),
  improvement: integer("improvement"),
  teacherScore: integer("teacher_score"),
  teacherNote: text("teacher_note"),
  sheetStatus: text("sheet_status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
