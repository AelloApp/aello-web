# Aello Focus
1. Paste the publishable key into `web/config.js` and `extension/config.js`.
2. Run `powershell -ExecutionPolicy Bypass -File setup.ps1`.
3. Supabase dashboard: Edge Functions > Secrets, add `GEMINI_API_KEY`.
4. Deploy `web/` to Vercel (`cd web; npx vercel --prod`). Set that URL as Site URL under Authentication > URL Configuration.
5. `edge://extensions` or `chrome://extensions`: Developer mode > Load unpacked > `extension/`.