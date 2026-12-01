import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2"
};

const server = http.createServer(async (request, response) => {
    try {
        if (!["GET", "HEAD"].includes(request.method)) {
            response.writeHead(405, { Allow: "GET, HEAD" });
            response.end("Method not allowed");
            return;
        }
        const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
        let pathname;
        try {
            pathname = decodeURIComponent(url.pathname);
        } catch {
            response.writeHead(400);
            response.end("Bad request");
            return;
        }
        const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
        if (relative.split("/").some((segment) => segment.startsWith("."))) {
            response.writeHead(403);
            response.end("Forbidden");
            return;
        }
        const filePath = path.resolve(root, relative);
        if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
            response.writeHead(403);
            response.end("Forbidden");
            return;
        }
        let target = filePath;
        const info = await stat(target).catch(() => null);
        if (info?.isDirectory()) target = path.join(target, "index.html");
        const data = await readFile(target);
        const extension = path.extname(target).toLowerCase();
        response.writeHead(200, {
            "Content-Type": mimeTypes[extension] || "application/octet-stream",
            "Content-Length": data.length,
            "Cache-Control": [".html", ".js", ".mjs", ".css"].includes(extension) ? "no-cache" : "public, max-age=3600",
            "X-Content-Type-Options": "nosniff"
        });
        response.end(request.method === "HEAD" ? undefined : data);
    } catch (error) {
        if (error?.code === "ENOENT") {
            response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
            response.end("Not found");
        } else {
            console.error(error);
            response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            response.end("Internal server error");
        }
    }
});

server.listen(port, host, () => {
    console.log(`BEHIND THE DARK is running at http://${host}:${port}`);
});
