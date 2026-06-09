import env from "dotenv";

const LoadEnv = () => {
  const env_path = process.env.NODE_ENV === "production" ? ".env.production" : ".env.development";
  console.log("before:", process.env.NODE_ENV);

  env.config({
    path: env_path,
    override: true,
  });

  console.log("after:", process.env.NODE_ENV);
};

export default LoadEnv;
