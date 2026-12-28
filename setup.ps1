# Needs Node.js, Git and GitHub CLI (run "gh auth login" first). Run from this folder.
$ErrorActionPreference = "Stop"
function Check { if ($LASTEXITCODE) { throw "Step failed; see the message above." } }
npx supabase login; Check   # sign in to the account that owns the new project
npx supabase link --project-ref mbxkdstngucxixlyfhri; Check
npx supabase db push --remote; Check
cd C:\Users\Failurebotabc\Downloads\aello-web
npx supabase functions deploy microsession --no-verify-jwt; Check
git init -b main; git add .; git commit -m "Aello web app and extension"; Check
gh repo create aello-web --private --source=. --push; Check
