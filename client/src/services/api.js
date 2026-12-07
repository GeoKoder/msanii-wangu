import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const businessAPI = {
  get: () => api.get("/business"),
  create: (data) => api.post("/business", data),
};

export const postsAPI = {
  getAll: () => api.get("/posts"),
  generate: () => api.post("/posts/generate"),
  update: (id, data) => api.patch(`/posts/${id}`, data),
};

export default api;
