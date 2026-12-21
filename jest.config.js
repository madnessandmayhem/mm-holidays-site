module.exports = {
  testEnvironment: "jsdom",
  // Filling in the whole form takes a few seconds, more on a slow CI runner.
  testTimeout: 30000,
  roots: ["<rootDir>/tests"],
  testMatch: ["**/*.test.ts", "**/*.test.tsx"],
  setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"],
  transform: {
    "^.+\\.[jt]sx?$": [
      "ts-jest",
      {
        isolatedModules: true,
        diagnostics: false,
        tsconfig: { jsx: "react", esModuleInterop: true, allowJs: true },
      },
    ],
  },
}
