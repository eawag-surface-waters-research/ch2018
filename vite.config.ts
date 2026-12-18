import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/ch2018/",
  plugins: [reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
});
