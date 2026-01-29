import { readFile, writeFile } from "fs/promises";
import { createServer } from "http";
import path from "path";
import crypto from "crypto";

const PORT = 3002;
const DATA_FILE = path.join("data", "links.json");

/* ---------- Helper functions ---------- */

// Load links from JSON file
const loadLinks = async () => {
    try {
        const data = await readFile(DATA_FILE, "utf-8");
        return JSON.parse(data);
    } catch (error) {
        if (error.code === "ENOENT") {
            await writeFile(DATA_FILE, JSON.stringify({}));
            return {};
        }
        throw error;
    }
};

// Save links to JSON file
const saveLinks = async (links) => {
    await writeFile(DATA_FILE, JSON.stringify(links, null, 2));
};

// Serve static files
const serveFile = async (res, filePath, contentType) => {
    try {
        const data = await readFile(filePath);
        res.writeHead(200, { "Content-Type": contentType });
        res.end(data);
    } catch {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("404 page not found");
    }
};

/* ---------- Server ---------- */

const server = createServer(async (req, res) => {

    /* ===== GET REQUESTS ===== */
    if (req.method === "GET") {

        if (req.url === "/") {
            return serveFile(res, path.join("public", "index.html"), "text/html");
        }

        if (req.url === "/style.css") {
            return serveFile(res, path.join("public", "style.css"), "text/css");
        }

        // Redirect short URL
        const links = await loadLinks();
        const shortCode = req.url.slice(1); // remove /

        if (links[shortCode]) {
            res.writeHead(302, { Location: links[shortCode] });
            return res.end();
        }

        res.writeHead(404, { "Content-Type": "text/plain" });
        return res.end("Short URL not found");
    }

    /* ===== POST REQUEST ===== */
    if (req.method === "POST" && req.url === "/shorten") {
        let body = "";

        req.on("data", chunk => {
            body += chunk;
        });

        req.on("end", async () => {
            try {
                const { url, shortCode } = JSON.parse(body);
                if (!url) {
                    res.writeHead(400, { "Content-Type": "text/plain" });
                    return res.end("URL is required");
                }

                const links = await loadLinks();
                const finalCode = shortCode || crypto.randomBytes(4).toString("hex");

                links[finalCode] = url;
                await saveLinks(links);

                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({
                    shortUrl: `http://localhost:${PORT}/${finalCode}`,
                    originalUrl: url
                }));


            } catch {
                res.writeHead(400, { "Content-Type": "text/plain" });
                res.end("Invalid request");
            }
        });
    }
});

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
