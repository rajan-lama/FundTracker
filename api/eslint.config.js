import node from "@finflow/config/eslint/node.js"

export default [
  ...node,
  {
    name: "@finflow/api",
    files: ["src/**/*.ts", "test/**/*.ts"],
    languageOptions: {
      globals: {
        describe: "readonly",
        it: "readonly",
        expect: "readonly",
        beforeAll: "readonly",
        beforeEach: "readonly",
        afterAll: "readonly",
        afterEach: "readonly"
      }
    }
  }
]
