$url = "https://yleofidqkimeanpuothv.supabase.co"
$key = $env:SUPABASE_SERVICE_ROLE_KEY
$headers = @{
    "apikey" = $key
    "Authorization" = "Bearer $key"
    "Prefer" = "return=minimal"
}
$resp = Invoke-WebRequest -Method Delete -Uri "$url/rest/v1/pauta_audiencias?id=neq.XXXXXXXXXX" -Headers $headers -UseBasicParsing
Write-Host "HTTP $($resp.StatusCode)"
