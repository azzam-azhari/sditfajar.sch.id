/**
 * Buka tunnel ngrok ke `next dev` (port 3000) di domain statis proyek.
 *
 * Persiapan sekali per mesin (token TIDAK pernah disimpan di repo):
 *   winget install --id Ngrok.Ngrok -e --source winget
 *   ngrok update
 *   ngrok config add-authtoken <TOKEN>   # tersimpan di %LOCALAPPDATA%\ngrok\ngrok.yml
 *
 * Pemakaian (dua terminal):
 *   Terminal 1: npm run dev
 *   Terminal 2: npm run ngrok   -> https://buffalo-anthill-smokeless.ngrok-free.dev
 *
 * Domain ini juga terdaftar di `allowedDevOrigins` (next.config.ts). Pengunjung baru melihat
 * halaman peringatan ngrok sekali; klien non-browser bisa melewatinya dengan header
 * `ngrok-skip-browser-warning: 1`.
 *
 * Di Windows binary WinGet dipanggil lewat path lengkap, karena `ngrok` di PATH bisa saja
 * pembungkus Python (pyngrok) yang tidak berfungsi.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const URL = "https://buffalo-anthill-smokeless.ngrok-free.dev";
const PORT = "3000";

const wingetBin = process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Microsoft", "WinGet", "Links", "ngrok.exe");
const bin = wingetBin && existsSync(wingetBin) ? wingetBin : "ngrok";

const child = spawn(bin, ["http", PORT, "--url", URL], { stdio: "inherit" });
child.on("error", (err) => {
  console.error(`Gagal menjalankan ngrok (${bin}): ${err.message}`);
  console.error("Pasang dulu: winget install --id Ngrok.Ngrok -e --source winget");
  process.exit(1);
});
child.on("exit", (code) => process.exit(code ?? 0));
