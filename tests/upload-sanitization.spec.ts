import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";
import { InMemoryRateLimiter } from "../src/lib/rate-limiter";
import { handleUploadRequest, UPLOAD_RATE_LIMIT } from "../src/lib/upload-handler";
import {
    ALLOWED_UPLOAD_FOLDERS,
    isValidUploadFolder,
    ALLOWED_IMAGE_EXTENSIONS,
    ALLOWED_IMAGE_MIME_TYPES,
    MAX_UPLOAD_FILE_BYTES,
    MAX_UPLOAD_CONTENT_LENGTH_BYTES,
    sanitizeFileExtension,
    validateImageMagicBytes,
    isAllowedImageMimeType,
    detectImageFormatFromBytes,
    validateContentLengthHeader,
    validateUploadFile,
    isValidScreenshotUrl,
} from "../src/lib/file-validation";


test.describe("Security: Upload Folder Sanitization & Validation (Audit 2.4 / CWE-22)", () => {
    test("isValidUploadFolder only permits explicitly allowed folders", () => {
        // Allowed folders
        expect(ALLOWED_UPLOAD_FOLDERS).toContain("avatars");
        expect(ALLOWED_UPLOAD_FOLDERS).toContain("screenshots");
        expect(ALLOWED_UPLOAD_FOLDERS).toContain("covers");

        expect(isValidUploadFolder("avatars")).toBe(true);
        expect(isValidUploadFolder("screenshots")).toBe(true);
        expect(isValidUploadFolder("covers")).toBe(true);

        // Path traversal attempts
        expect(isValidUploadFolder("../malicious")).toBe(false);
        expect(isValidUploadFolder("../../etc")).toBe(false);
        expect(isValidUploadFolder("..%2F..%2Fetc")).toBe(false);
        expect(isValidUploadFolder("/avatars")).toBe(false);

        // Unauthorized / Arbitrary folders
        expect(isValidUploadFolder("admin")).toBe(false);
        expect(isValidUploadFolder("backups")).toBe(false);
        expect(isValidUploadFolder("temp")).toBe(false);
        expect(isValidUploadFolder("system")).toBe(false);

        // Edge cases
        expect(isValidUploadFolder("")).toBe(false);
        expect(isValidUploadFolder("   ")).toBe(false);
        expect(isValidUploadFolder(null)).toBe(false);
        expect(isValidUploadFolder(undefined)).toBe(false);
        expect(isValidUploadFolder(12345)).toBe(false);
        expect(isValidUploadFolder({})).toBe(false);
    });

    test("sanitizeFileExtension strips dangerous extensions and normalizes safe formats", () => {
        // Whitelisted formats
        expect(ALLOWED_IMAGE_EXTENSIONS).toContain("png");
        expect(ALLOWED_IMAGE_EXTENSIONS).toContain("jpg");
        expect(ALLOWED_IMAGE_EXTENSIONS).toContain("jpeg");
        expect(ALLOWED_IMAGE_EXTENSIONS).toContain("gif");
        expect(ALLOWED_IMAGE_EXTENSIONS).toContain("webp");

        expect(sanitizeFileExtension("avatar.png")).toBe("png");
        expect(sanitizeFileExtension("screenshot.jpg")).toBe("jpg");
        expect(sanitizeFileExtension("cover.jpeg")).toBe("jpeg");
        expect(sanitizeFileExtension("animated.gif")).toBe("gif");
        expect(sanitizeFileExtension("image.webp")).toBe("webp");

        // Case insensitivity
        expect(sanitizeFileExtension("PHOTO.PNG")).toBe("png");
        expect(sanitizeFileExtension("IMAGE.WEBP")).toBe("webp");

        // Dangerous / Executable extensions fallback to webp
        expect(sanitizeFileExtension("payload.exe")).toBe("webp");
        expect(sanitizeFileExtension("script.php")).toBe("webp");
        expect(sanitizeFileExtension("shell.sh")).toBe("webp");
        expect(sanitizeFileExtension("exploit.js")).toBe("webp");
        expect(sanitizeFileExtension("archive.tar.gz")).toBe("webp");
        expect(sanitizeFileExtension("no_extension")).toBe("webp");
    });

    test("validateImageMagicBytes verifies legitimate signatures and blocks malicious payloads", async () => {
        // Valid PNG header: 89 50 4E 47 0D 0A 1A 0A
        const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
        const pngFile = new File([pngBytes], "valid.png", { type: "image/png" });
        expect(await validateImageMagicBytes(pngFile)).toBe(true);

        // Valid JPEG header: FF D8 FF
        const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
        const jpegFile = new File([jpegBytes], "valid.jpg", { type: "image/jpeg" });
        expect(await validateImageMagicBytes(jpegFile)).toBe(true);

        // Valid GIF89a header: 47 49 46 38 39 61
        const gifBytes = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00]);
        const gifFile = new File([gifBytes], "valid.gif", { type: "image/gif" });
        expect(await validateImageMagicBytes(gifFile)).toBe(true);

        // Valid WEBP header: RIFF (bytes 0-3) + WEBP (bytes 8-11)
        const webpBytes = new Uint8Array([
            0x52, 0x49, 0x46, 0x46, // RIFF
            0x00, 0x00, 0x00, 0x00, // Size
            0x57, 0x45, 0x42, 0x50, // WEBP
        ]);
        const webpFile = new File([webpBytes], "valid.webp", { type: "image/webp" });
        expect(await validateImageMagicBytes(webpFile)).toBe(true);

        // Fake image / Malicious text script disguised as image
        const fakeBytes = new TextEncoder().encode("<?php phpinfo(); ?> <script>alert(1)</script>");
        const fakeFile = new File([fakeBytes], "fake.png", { type: "image/png" });
        expect(await validateImageMagicBytes(fakeFile)).toBe(false);
    });

    test("unauthenticated upload request to /api/upload returns 401 Unauthorized", async ({ request }) => {
        const response = await request.post("/api/upload", {
            data: {},
        });
        expect(response.status()).toBe(401);
        const data = await response.json();
        expect(data.error).toBe("Unauthorized");
    });

    test("authenticated session rejects invalid upload folders with 400 Bad Request", async ({ page }) => {
        const timestamp = Date.now();
        const testEmail = `upload_test_${timestamp}@test.com`;
        const testPassword = "testPassword123";

        // Create test user in DB
        const hashedPassword = await bcrypt.hash(testPassword, 10);
        const user = await prisma.user.create({
            data: {
                username: `upload_usr_${timestamp}`,
                email: testEmail,
                password: hashedPassword,
            },
        });

        try {
            // Log in
            await page.goto("/login", { waitUntil: "load" });
            await page.getByLabel("E-mail").fill(testEmail);
            await page.getByLabel("Senha").fill(testPassword);
            await page.getByRole("button", { name: "Entrar" }).click();
            await expect(page.locator("body")).toContainText("Quest", { timeout: 15000 });

            // Execute upload API calls within authenticated browser session context
            const resultInvalidFolder = await page.evaluate(async () => {
                const formData = new FormData();
                // 12 bytes valid PNG
                const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
                const blob = new Blob([pngBytes], { type: "image/png" });
                formData.append("file", blob, "test.png");
                formData.append("folder", "../../../malicious_dir");

                const res = await fetch("/api/upload", {
                    method: "POST",
                    body: formData,
                });
                const body = await res.json();
                return { status: res.status, body };
            });

            expect(resultInvalidFolder.status).toBe(400);
            expect(resultInvalidFolder.body.error).toContain("Pasta de upload inválida");

            // Test another unauthorized folder name
            const resultUnauthorizedFolder = await page.evaluate(async () => {
                const formData = new FormData();
                const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
                const blob = new Blob([pngBytes], { type: "image/png" });
                formData.append("file", blob, "test.png");
                formData.append("folder", "secrets");

                const res = await fetch("/api/upload", {
                    method: "POST",
                    body: formData,
                });
                const body = await res.json();
                return { status: res.status, body };
            });

            expect(resultUnauthorizedFolder.status).toBe(400);
            expect(resultUnauthorizedFolder.body.error).toContain("Pasta de upload inválida");

            // Reject SVG upload (C3/M3)
            const resultSvgUpload = await page.evaluate(async () => {
                const formData = new FormData();
                const svgBytes = new TextEncoder().encode(
                    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
                );
                const blob = new Blob([svgBytes], { type: "image/svg+xml" });
                formData.append("file", blob, "xss.svg");

                const res = await fetch("/api/upload", {
                    method: "POST",
                    body: formData,
                });
                const body = await res.json();
                return { status: res.status, body };
            });

            expect(resultSvgUpload.status).toBe(400);

            // Reject MIME-spoofed PNG bytes declared as image/jpeg (C3/M3)
            const resultSpoofedMime = await page.evaluate(async () => {
                const formData = new FormData();
                const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
                const blob = new Blob([pngBytes], { type: "image/jpeg" });
                formData.append("file", blob, "fake.jpg");

                const res = await fetch("/api/upload", {
                    method: "POST",
                    body: formData,
                });
                const body = await res.json();
                return { status: res.status, body };
            });

            expect(resultSpoofedMime.status).toBe(400);
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });

    test("Security: isValidScreenshotUrl strictly allows authorized storage origins and blocks SSRF/tracking (Audit 2.3 / CWE-20)", () => {
        // 1. Authorized Vercel Blob URLs
        expect(isValidScreenshotUrl("https://abc123hash.public.blob.vercel-storage.com/screenshots/my-print.png")).toBe(true);
        expect(isValidScreenshotUrl("https://blob.vercel-storage.com/screenshots/my-print.webp")).toBe(true);

        // 2. Authorized Local Relative Paths
        expect(isValidScreenshotUrl("/uploads/screenshots/pic.jpg")).toBe(true);
        expect(isValidScreenshotUrl("/uploads/avatars/user-123.png")).toBe(true);

        // 3. Authorized Game CDNs
        expect(isValidScreenshotUrl("https://images.igdb.com/igdb/image/upload/t_1080p/co1abc.jpg")).toBe(true);
        expect(isValidScreenshotUrl("https://cdn.cloudflare.steamstatic.com/steam/apps/1086940/header.jpg")).toBe(true);
        expect(isValidScreenshotUrl("https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/123/ss_1.jpg")).toBe(true);
        expect(isValidScreenshotUrl("https://steamcdn-a.akamaihd.net/steam/apps/456/capsule.jpg")).toBe(true);
        expect(isValidScreenshotUrl("https://images.unsplash.com/photo-12345")).toBe(true);

        // 4. Rejection of Arbitrary / Malicious External Domains (IP Tracking)
        expect(isValidScreenshotUrl("https://attacker.com/tracking.png")).toBe(false);
        expect(isValidScreenshotUrl("https://evil-site.org/beacon.gif")).toBe(false);
        expect(isValidScreenshotUrl("https://google.com/pixel.png")).toBe(false);
        expect(isValidScreenshotUrl("https://analytics.thirdparty.com/collect")).toBe(false);

        // 5. Rejection of Private IP Addresses and Cloud Metadata (SSRF Defense)
        expect(isValidScreenshotUrl("https://169.254.169.254/latest/meta-data")).toBe(false);
        expect(isValidScreenshotUrl("http://192.168.1.1/router-login")).toBe(false);
        expect(isValidScreenshotUrl("http://10.0.0.1/admin.png")).toBe(false);
        expect(isValidScreenshotUrl("http://172.16.0.1/exploit.jpg")).toBe(false);

        // 6. Rejection of Dangerous Protocols
        expect(isValidScreenshotUrl("javascript:alert(1)")).toBe(false);
        expect(isValidScreenshotUrl("file:///etc/passwd")).toBe(false);
        expect(isValidScreenshotUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(false);
        expect(isValidScreenshotUrl("ftp://ftp.example.com/file.png")).toBe(false);

        // 7. Rejection of Insecure HTTP on External Hosts
        expect(isValidScreenshotUrl("http://images.igdb.com/pic.png")).toBe(false);
        expect(isValidScreenshotUrl("http://blob.vercel-storage.com/pic.png")).toBe(false);

        // 8. Rejection of Path Traversal in Relative Paths
        expect(isValidScreenshotUrl("/uploads/../secret.txt")).toBe(false);
        expect(isValidScreenshotUrl("/uploads/../../etc/passwd")).toBe(false);
        expect(isValidScreenshotUrl("/uploads//malicious")).toBe(false);
        expect(isValidScreenshotUrl("/uploads/c:/windows/win.ini")).toBe(false);

        // 9. Rejection of Invalid Inputs
        expect(isValidScreenshotUrl("")).toBe(false);
        expect(isValidScreenshotUrl("   ")).toBe(false);
        expect(isValidScreenshotUrl(null)).toBe(false);
        expect(isValidScreenshotUrl(undefined)).toBe(false);
        expect(isValidScreenshotUrl(12345)).toBe(false);
        expect(isValidScreenshotUrl({})).toBe(false);
        expect(isValidScreenshotUrl("not-a-valid-url")).toBe(false);
    });

    test("validateContentLengthHeader enforces 413 for overflow and 400 for malformed headers (C3)", () => {
        // Allowed
        expect(validateContentLengthHeader(null)).toEqual({ ok: true });
        expect(validateContentLengthHeader("0")).toEqual({ ok: true });
        expect(validateContentLengthHeader(String(MAX_UPLOAD_CONTENT_LENGTH_BYTES))).toEqual({ ok: true });

        // Overflow -> 413
        const overflow = validateContentLengthHeader(String(MAX_UPLOAD_CONTENT_LENGTH_BYTES + 1));
        expect(overflow.ok).toBe(false);
        if (!overflow.ok) {
            expect(overflow.status).toBe(413);
        }

        const huge = validateContentLengthHeader("50000000");
        expect(huge.ok).toBe(false);
        if (!huge.ok) {
            expect(huge.status).toBe(413);
        }

        // Malformed / negative / non-integer -> 400
        for (const invalid of ["-1", "abc", "12.5", ""]) {
            const result = validateContentLengthHeader(invalid);
            expect(result.ok).toBe(false);
            if (!result.ok) {
                expect(result.status).toBe(400);
            }
        }
    });

    test("isAllowedImageMimeType and detectImageFormatFromBytes reject SVG and unsafe payloads (C3)", () => {
        expect(ALLOWED_IMAGE_MIME_TYPES).toEqual(["image/png", "image/jpeg", "image/webp", "image/gif"]);

        expect(isAllowedImageMimeType("image/png")).toBe(true);
        expect(isAllowedImageMimeType("image/jpeg")).toBe(true);
        expect(isAllowedImageMimeType("image/webp")).toBe(true);
        expect(isAllowedImageMimeType("image/gif")).toBe(true);

        expect(isAllowedImageMimeType("image/svg+xml")).toBe(false);
        expect(isAllowedImageMimeType("text/html")).toBe(false);
        expect(isAllowedImageMimeType("image/x-icon")).toBe(false);
        expect(isAllowedImageMimeType("")).toBe(false);
        expect(isAllowedImageMimeType(null)).toBe(false);

        // Short payload (< 12 bytes)
        expect(detectImageFormatFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();

        // Raw SVG markup
        const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
        expect(detectImageFormatFromBytes(svgBytes)).toBeNull();
    });

    test("validateUploadFile derives extension/contentType from magic bytes and blocks MIME spoofing (C3)", async () => {
        const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
        const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
        const gifBytes = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00]);
        const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);

        // Valid files even with misleading filenames -> extension & mimeType derived from magic bytes
        const pngRes = await validateUploadFile(new File([pngBytes], "evil.svg", { type: "image/png" }));
        expect(pngRes.ok).toBe(true);
        if (pngRes.ok) {
            expect(pngRes.mimeType).toBe("image/png");
            expect(pngRes.extension).toBe("png");
        }

        const jpegRes = await validateUploadFile(new File([jpegBytes], "shell.php", { type: "image/jpeg" }));
        expect(jpegRes.ok).toBe(true);
        if (jpegRes.ok) {
            expect(jpegRes.mimeType).toBe("image/jpeg");
            expect(jpegRes.extension).toBe("jpg");
        }

        const gifRes = await validateUploadFile(new File([gifBytes], "payload.html", { type: "image/gif" }));
        expect(gifRes.ok).toBe(true);
        if (gifRes.ok) {
            expect(gifRes.mimeType).toBe("image/gif");
            expect(gifRes.extension).toBe("gif");
        }

        const webpRes = await validateUploadFile(new File([webpBytes], "script.js", { type: "image/webp" }));
        expect(webpRes.ok).toBe(true);
        if (webpRes.ok) {
            expect(webpRes.mimeType).toBe("image/webp");
            expect(webpRes.extension).toBe("webp");
        }

        // Uppercase MIME normalized
        const upperRes = await validateUploadFile(new File([pngBytes], "photo.png", { type: "IMAGE/PNG" }));
        expect(upperRes.ok).toBe(true);
        if (upperRes.ok) {
            expect(upperRes.mimeType).toBe("image/png");
            expect(upperRes.extension).toBe("png");
        }

        // SVG upload -> 400
        const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
        const svgRes = await validateUploadFile(new File([svgBytes], "xss.svg", { type: "image/svg+xml" }));
        expect(svgRes.ok).toBe(false);
        if (!svgRes.ok) {
            expect(svgRes.status).toBe(400);
        }

        // Polyglot MIME spoofing: valid PNG bytes declared as image/svg+xml -> 400
        const polyglotRes = await validateUploadFile(new File([pngBytes], "polyglot.svg", { type: "image/svg+xml" }));
        expect(polyglotRes.ok).toBe(false);
        if (!polyglotRes.ok) {
            expect(polyglotRes.status).toBe(400);
        }

        // Cross-format MIME spoofing: PNG bytes as image/jpeg, JPEG bytes as image/png -> 400
        const pngAsJpeg = await validateUploadFile(new File([pngBytes], "fake.jpg", { type: "image/jpeg" }));
        expect(pngAsJpeg.ok).toBe(false);
        if (!pngAsJpeg.ok) {
            expect(pngAsJpeg.status).toBe(400);
        }

        const jpegAsPng = await validateUploadFile(new File([jpegBytes], "fake.png", { type: "image/png" }));
        expect(jpegAsPng.ok).toBe(false);
        if (!jpegAsPng.ok) {
            expect(jpegAsPng.status).toBe(400);
        }

        // Fake script payload declared as image/png -> 400
        const fakeScript = new TextEncoder().encode("<?php phpinfo(); ?> <script>alert(1)</script>");
        const fakeRes = await validateUploadFile(new File([fakeScript], "fake.png", { type: "image/png" }));
        expect(fakeRes.ok).toBe(false);
        if (!fakeRes.ok) {
            expect(fakeRes.status).toBe(400);
        }

        // Empty file -> 400
        const emptyRes = await validateUploadFile(new File([], "empty.png", { type: "image/png" }));
        expect(emptyRes.ok).toBe(false);
        if (!emptyRes.ok) {
            expect(emptyRes.status).toBe(400);
        }

        // Oversized file -> 413
        const oversizedBytes = new Uint8Array(MAX_UPLOAD_FILE_BYTES + 1);
        oversizedBytes.set(pngBytes);
        const oversizedRes = await validateUploadFile(new File([oversizedBytes], "big.png", { type: "image/png" }));
        expect(oversizedRes.ok).toBe(false);
        if (!oversizedRes.ok) {
            expect(oversizedRes.status).toBe(413);
        }
    });

    test("handleUploadRequest rejects unauthenticated (401) and rate-limited (429) requests before parsing formData (C3/M3)", async () => {
        const limiter = new InMemoryRateLimiter();
        let formDataCalls = 0;
        let putBlobCalls = 0;

        const makeReq = (headers?: Record<string, string>) => ({
            headers: new Headers(headers),
            formData: async () => {
                formDataCalls++;
                return new FormData();
            },
        });

        const unauthRes = await handleUploadRequest(makeReq(), {
            getUserId: async () => null,
            limiter,
            putBlob: async () => {
                putBlobCalls++;
                return { url: "https://example.com/blob.png" };
            },
        });
        expect(unauthRes).toEqual({ status: 401, body: { error: "Não autorizado." } });
        expect(formDataCalls).toBe(0);
        expect(putBlobCalls).toBe(0);

        for (let i = 0; i < UPLOAD_RATE_LIMIT; i++) {
            limiter.check("upload:user:user-rl", UPLOAD_RATE_LIMIT, 60);
        }

        const limitedRes = await handleUploadRequest(makeReq(), {
            getUserId: async () => "user-rl",
            limiter,
            putBlob: async () => {
                putBlobCalls++;
                return { url: "https://example.com/blob.png" };
            },
        });
        expect(limitedRes.status).toBe(429);
        expect(formDataCalls).toBe(0);
        expect(putBlobCalls).toBe(0);
    });

    test("handleUploadRequest rejects oversized (413) and malformed (400) Content-Length before formData() (C3/M3)", async () => {
        const limiter = new InMemoryRateLimiter();
        let formDataCalls = 0;
        let putBlobCalls = 0;

        const makeReq = (contentLength: string) => ({
            headers: new Headers({ "content-length": contentLength }),
            formData: async () => {
                formDataCalls++;
                return new FormData();
            },
        });

        const overflowRes = await handleUploadRequest(
            makeReq(String(MAX_UPLOAD_CONTENT_LENGTH_BYTES + 1)),
            {
                getUserId: async () => "user-1",
                limiter,
                putBlob: async () => {
                    putBlobCalls++;
                    return { url: "https://example.com/blob.png" };
                },
            },
        );
        expect(overflowRes.status).toBe(413);

        const malformedRes = await handleUploadRequest(makeReq("invalid"), {
            getUserId: async () => "user-1",
            limiter,
            putBlob: async () => {
                putBlobCalls++;
                return { url: "https://example.com/blob.png" };
            },
        });
        expect(malformedRes.status).toBe(400);
        expect(formDataCalls).toBe(0);
        expect(putBlobCalls).toBe(0);
    });

    test("handleUploadRequest blocks SVG and MIME-spoofed payloads without calling putBlob (C3/M3)", async () => {
        const limiter = new InMemoryRateLimiter();
        let putBlobCalls = 0;
        const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
        const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
        const scriptBytes = new TextEncoder().encode("<?php phpinfo(); ?> <script>alert(1)</script>");

        const cases = [
            new File([svgBytes], "xss.svg", { type: "image/svg+xml" }),
            new File([pngBytes], "polyglot.svg", { type: "image/svg+xml" }),
            new File([pngBytes], "fake.jpg", { type: "image/jpeg" }),
            new File([scriptBytes], "fake.png", { type: "image/png" }),
        ];

        for (const file of cases) {
            const formData = new FormData();
            formData.append("file", file);

            const res = await handleUploadRequest(
                { headers: new Headers(), formData: async () => formData },
                {
                    getUserId: async () => "user-1",
                    limiter,
                    putBlob: async () => {
                        putBlobCalls++;
                        return { url: "https://example.com/should-not-upload.png" };
                    },
                },
            );
            expect(res.status).toBe(400);
        }

        expect(putBlobCalls).toBe(0);
    });

    test("handleUploadRequest passes Buffer and magic-byte-derived contentType/extension to putBlob (C3/M3)", async () => {
        const limiter = new InMemoryRateLimiter();
        const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
        const formData = new FormData();
        formData.append("file", new File([pngBytes], "evil.svg", { type: "IMAGE/PNG" }));
        formData.append("folder", "avatars");

        let capturedFilename = "";
        let capturedBody: Buffer | null = null;
        let capturedContentType = "";

        const res = await handleUploadRequest(
            { headers: new Headers(), formData: async () => formData },
            {
                getUserId: async () => "user-42",
                limiter,
                now: () => 1700000000000,
                putBlob: async (filename, body, options) => {
                    capturedFilename = filename;
                    capturedBody = body;
                    capturedContentType = options.contentType;
                    return { url: "https://abc.public.blob.vercel-storage.com/avatars/user-42.png" };
                },
            },
        );

        expect(res).toEqual({
            status: 200,
            body: { url: "https://abc.public.blob.vercel-storage.com/avatars/user-42.png" },
        });
        expect(capturedFilename).toBe("avatars/user-42-1700000000000.png");
        expect(Buffer.isBuffer(capturedBody)).toBe(true);
        expect(capturedContentType).toBe("image/png");
    });

    test("route.ts delegates POST to handleUploadRequest with auth, uploadRateLimiter, and Vercel Blob put (C3/M3)", () => {
        const routeSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/api/upload/route.ts"),
            "utf8",
        );

        expect(routeSrc).toContain("handleUploadRequest(request,");
        expect(routeSrc).toContain("await auth()");
        expect(routeSrc).toContain("limiter: uploadRateLimiter");
        expect(routeSrc).toContain("put(filename, buffer, options)");
    });
});

