# HermitOps koordinatörü (backend) — Render / Docker
# Monorepo: coordinator, payments/x402-proto ve shared birbirine bağlıdır; tüm repo gerekir.
# Koordinatör TypeScript'i doğrudan çalıştırır (derleme adımı yok); Node 24 şarttır
# (native tip çıkarma + node:sqlite).
FROM node:24-slim

WORKDIR /app

# Önce manifest'ler (katman önbelleği için), sonra kaynak.
COPY . .

# Workspace bağımlılıkları (çalışma zamanı; coordinator'ın deps'i "dependencies" altında).
RUN npm install --omit=dev --no-audit --no-fund

# Render PORT'u otomatik verir; kod process.env.PORT'u okur. 0.0.0.0'a bağlanmak zorunludur.
ENV HOST=0.0.0.0
ENV NODE_ENV=production

# Yalnızca belgeleme amaçlı; Render gerçek portu PORT env'iyle belirler.
EXPOSE 8787

# coordinator workspace'inin start script'ini çalıştırır (cwd = coordinator/).
CMD ["npm", "--workspace", "coordinator", "start"]
