import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const cspDirectives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://va.vercel-scripts.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https://images.igdb.com https://*.googleusercontent.com https://*.public.blob.vercel-storage.com https://avatars.githubusercontent.com https://*.steamstatic.com https://*.steampowered.com https://steamcdn-a.akamaihd.net https://*.isthereanydeal.com https://images.unsplash.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://*.public.blob.vercel-storage.com https://vitals.vercel-insights.com https://va.vercel-scripts.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
].join("; ");

const nextConfig: NextConfig = {
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "images.igdb.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "lh3.googleusercontent.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "*.public.blob.vercel-storage.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "avatars.githubusercontent.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "*.steamstatic.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "shared.cloudflare.steamstatic.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "shared.akamai.steamstatic.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "cdn.cloudflare.steamstatic.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "cdn.akamai.steamstatic.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "steamcdn-a.akamaihd.net",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "assets.isthereanydeal.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "*.isthereanydeal.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "images.unsplash.com",
                pathname: "/**",
            },
        ],
    },
    reactCompiler: true,
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    { key: "X-Frame-Options", value: "DENY" },
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
                    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
                    { key: "Content-Security-Policy", value: cspDirectives },
                ],
            },
        ];
    },
};

export default nextConfig;
