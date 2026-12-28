:: Deploy da Edge Function projuris-sync no Supabase
:: Execute este arquivo uma vez para fazer o deploy e configurar os secrets.
:: Pré-requisito: ter o Supabase CLI instalado (https://supabase.com/docs/guides/cli)

@echo off
setlocal
if "%SUPABASE_ACCESS_TOKEN%"=="" (echo Defina SUPABASE_ACCESS_TOKEN & exit /b 1)
if "%PROJURIS_CLIENT_SECRET%"=="" (echo Defina PROJURIS_CLIENT_SECRET & exit /b 1)

:: ── Configurações ─────────────────────────────────────────────────────────────
set SUPABASE_PROJECT_REF=yleofidqkimeanpuothv
:: defina SUPABASE_ACCESS_TOKEN como variavel de ambiente do Windows antes de rodar

:: Secrets da API Projuris ADV
set PROJURIS_BASE_URL=https://service.projurisadv.com.br
set PROJURIS_CLIENT_ID=api_cliente_codigo_122785
:: defina PROJURIS_CLIENT_SECRET como variavel de ambiente do Windows antes de rodar
set DIAS_PAUTA=365

:: ──────────────────────────────────────────────────────────────────────────────

echo [1/3] Vinculando projeto Supabase...
supabase link --project-ref %SUPABASE_PROJECT_REF% --access-token %SUPABASE_ACCESS_TOKEN%

echo [2/3] Configurando secrets...
supabase secrets set PROJURIS_BASE_URL=%PROJURIS_BASE_URL% --project-ref %SUPABASE_PROJECT_REF% --access-token %SUPABASE_ACCESS_TOKEN%
supabase secrets set PROJURIS_CLIENT_ID=%PROJURIS_CLIENT_ID% --project-ref %SUPABASE_PROJECT_REF% --access-token %SUPABASE_ACCESS_TOKEN%
supabase secrets set PROJURIS_CLIENT_SECRET=%PROJURIS_CLIENT_SECRET% --project-ref %SUPABASE_PROJECT_REF% --access-token %SUPABASE_ACCESS_TOKEN%
supabase secrets set DIAS_PAUTA=%DIAS_PAUTA% --project-ref %SUPABASE_PROJECT_REF% --access-token %SUPABASE_ACCESS_TOKEN%

echo [3/3] Fazendo deploy da Edge Function...
supabase functions deploy projuris-sync --project-ref %SUPABASE_PROJECT_REF% --access-token %SUPABASE_ACCESS_TOKEN%

echo.
echo === Deploy concluido! ===
echo A funcao roda automaticamente todos os dias as 06:00 BRT.
echo Para testar manualmente, acesse o painel do Supabase:
echo   https://supabase.com/dashboard/project/%SUPABASE_PROJECT_REF%/functions
echo.
pause
