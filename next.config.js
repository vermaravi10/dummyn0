/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  basePath: "",
  images: {
    unoptimized: true,
    domains: ["d2u9qg0nfr.cloudfront.net"],
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
          {
            key: "Access-Control-Allow-Methods",
            value: "GET, POST, PUT, DELETE, OPTIONS",
          },
          {
            key: "Access-Control-Allow-Headers",
            value: "*",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
