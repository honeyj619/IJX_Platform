@echo off
rem 兼容旧入口：统一转交 preview.mjs（ensure 有则沿用、无则拉起常驻）
cd /d D:\WorkBuddy_Workspace\IJX_Platform
node tools\preview\preview.mjs ensure
