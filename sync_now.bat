@echo off
chcp 65001 >nul
echo ========================================================
echo   启东·江浙沪软件招标雷达 — 本地一键立即巡检并同步至手机网页
echo ========================================================
cd /d "%~dp0"
python scripts/fetch_tenders.py
if errorlevel 1 (
    echo [错误] 采集脚本执行异常，请检查网络连接。
    pause
    exit /b 1
)
python scripts/notify_digest.py
git add data/tenders.json data/tenders_bundle.js
git diff --staged --quiet
if errorlevel 1 (
    git commit -m "chore(data): manual local sync JZH tenders"
    git push
    echo [完成] 最新标讯与变更提醒已推送至 GitHub Pages，手机刷新即可查看！
) else (
    echo [完成] 当前已是最新标讯数据。
)
pause
