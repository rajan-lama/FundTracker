declare module "fastify" {
  interface FastifyRequest {
    userId: string
    userRole: "USER" | "ADMIN"
  }

  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>
    requireAdmin: (request: FastifyRequest) => Promise<void>
  }
}

export {}
