# Gunakan Node.js versi 18 sebagai base image
FROM node:18

# Set working directory
WORKDIR /app

# Copy file package.json dan package-lock.json terlebih dahulu
COPY package.json package-lock.json ./

# Install dependencies
RUN npm install

# Copy semua kode sumber setelah dependency terpasang
COPY . .

# Jika proyek memerlukan build, jalankan build (opsional, bisa dihapus jika tidak perlu)
RUN npm run build

# Tentukan port yang sesuai dengan `docker-compose.yml`
EXPOSE 9002

# Gunakan entrypoint.sh sebagai perintah default
CMD ["sh", "-c", "npm run push:prod && npm run start"]
