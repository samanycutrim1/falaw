@echo off
:: Dispara a Edge Function projuris-sync no Supabase (sistema oficial de sync)
curl -s -X POST ^
  "https://yleofidqkimeanpuothv.supabase.co/functions/v1/projuris-sync" ^
  -H "Authorization: Bearer %SUPABASE_SERVICE_ROLE_KEY%" ^
  -H "Content-Type: application/json" ^
  >> "%~dp0..\logs\pauta_sync.log" 2>&1
echo Sync disparado: %date% %time% >> "%~dp0..\logs\pauta_sync.log"
