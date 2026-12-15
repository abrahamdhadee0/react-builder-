<#
 Loads k8s/.env into the current PowerShell session. Dot-source it:
   . .\load-env.ps1 -Service account      # also sets DB_PASSWORD for that service
 Services: account | workspace | intelligence | gateway | config | none
#>
param(
  [ValidateSet('account','workspace','intelligence','gateway','config','none')]
  [string]$Service = 'none',
  [string]$File = (Join-Path $PSScriptRoot 'k8s\.env')
)
if (-not (Test-Path $File)) { Write-Error "Not found: $File (copy k8s/.env.example to k8s/.env)"; return }
Get-Content $File | ForEach-Object {
  $line = $_.Trim()
  if ($line -eq '' -or $line.StartsWith('#')) { return }
  $i = $line.IndexOf('=')
  if ($i -lt 1) { return }
  $name = $line.Substring(0, $i).Trim()
  $val = $line.Substring($i + 1).Trim().Trim('"').Trim("'")
  Set-Item -Path "Env:$name" -Value $val
}
switch ($Service) {
  'account'      { $env:DB_PASSWORD = $env:ACCOUNT_DB_PASSWORD }
  'workspace'    { $env:DB_PASSWORD = $env:WORKSPACE_DB_PASSWORD }
  'intelligence' { $env:DB_PASSWORD = $env:INTELLIGENCE_DB_PASSWORD }
}
Write-Host "Loaded $File into this session (Service=$Service)."
