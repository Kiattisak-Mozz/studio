/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { hostname: "oaidalleapiprodscus.blob.core.windows.net" },
      { hostname: "*.openai.com" },
    ],
  },
};

export default nextConfig;
