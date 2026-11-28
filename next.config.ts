import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/justsent/privacy",
        destination: "https://justsent.app/privacy",
        permanent: true,
      },
      {
        source: "/justsent/terms",
        destination: "https://justsent.app/terms",
        permanent: true,
      },
      {
        source: "/justsent/delete-account",
        destination: "https://justsent.app/delete-account",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
