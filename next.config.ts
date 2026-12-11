import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  devIndicators: false,
  webpack: (config, { dev }) => {
    if (dev) {
      const existingIgnored = config.watchOptions?.ignored;
      const baseIgnored = Array.isArray(existingIgnored)
        ? existingIgnored.filter((item: unknown): item is string => typeof item === "string")
        : [];
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [
          ...(baseIgnored.length > 0 ? baseIgnored : ["**/.git/**", "**/node_modules/**", "**/.next/**"]),
          "**/data/**",
          "**/public/*.csv",
        ],
      };
    }
    return config;
  },
};

export default nextConfig;
