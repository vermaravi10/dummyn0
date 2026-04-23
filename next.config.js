/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  basePath: "",
  images: {
    unoptimized: true,
    domains: ["d2u9qg0nfr.cloudfront.net"]
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "credentialless",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
