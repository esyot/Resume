import { createRouter, createWebHistory } from "vue-router";
import Home from "./components/Home.vue";

const routes = [
  {
    path: "/",
    name: "",
    component: Home,
  },
  {
    path: "/home",
    name: "Home",
    component: Home,
  },
  {
    path: "/project/:slug",
    name: "Project",
    component: () => import("./components/Project.vue"),
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,

  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    } else {
      return { top: 0 };
    }
  },
});

export default router;
