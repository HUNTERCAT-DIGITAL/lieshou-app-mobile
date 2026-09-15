module.exports = {
  preset: "jest-expo",
  setupFiles: ["./jest.setup.js"],
  // 覆盖率统计范围（仅 src，排除测试自身；对齐 .ai/TESTING.md 起步 50% 不阻断策略）
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.{test,spec}.{ts,tsx}", "!src/**/__tests__/**"],
  coverageThreshold: {
    global: {
      branches: 50,
      functions: 50,
      lines: 50,
      statements: 50,
    },
  },
  // 共享包自 2026-09-14 起从内网 Nexus 装进 node_modules，无需 moduleNameMapper 映射到源码
  testPathIgnorePatterns: ["/node_modules/", "/dist/", "/.expo/"],
  // jest-expo preset 默认的 transformIgnorePatterns 漏了 `@react-native+js-polyfills`
  // （pnpm 把包放在 .pnpm/<name>+<ver>/node_modules/，目录名里用 `+` 而不是 `/`）。
  // 用 .pnpm 路径前缀做白名单，让 babel 处理 .pnpm 下所有 react-native 系包。
  transformIgnorePatterns: [
    "node_modules/(?!(.pnpm/.*(@react-native(\\+.*)?|react-native(\\+.*)?|@react-navigation(\\+.*)?|expo(\\+.*)?|@expo(\\+.*)?/.*|@react-native-async-storage(\\+.*)?|@unimodules/.*)|(jest-)?react-native|@react-native(-community)?|@react-navigation/.*|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg))",
  ],
};
