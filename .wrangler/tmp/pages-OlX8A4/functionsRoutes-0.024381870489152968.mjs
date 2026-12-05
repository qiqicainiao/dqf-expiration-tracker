import { onRequest as ___bottrack___path___js_onRequest } from "D:\\phpstudy_pro\\WWW\\qianduan\\dqf-expiration-tracker\\functions\\_bottrack\\[[path]].js"
import { onRequest as __bff___path___js_onRequest } from "D:\\phpstudy_pro\\WWW\\qianduan\\dqf-expiration-tracker\\functions\\bff\\[[path]].js"
import { onRequest as __manifests___path___js_onRequest } from "D:\\phpstudy_pro\\WWW\\qianduan\\dqf-expiration-tracker\\functions\\manifests\\[[path]].js"
import { onRequest as ___middleware_js_onRequest } from "D:\\phpstudy_pro\\WWW\\qianduan\\dqf-expiration-tracker\\functions\\_middleware.js"

export const routes = [
    {
      routePath: "/_bottrack/:path*",
      mountPath: "/_bottrack",
      method: "",
      middlewares: [],
      modules: [___bottrack___path___js_onRequest],
    },
  {
      routePath: "/bff/:path*",
      mountPath: "/bff",
      method: "",
      middlewares: [],
      modules: [__bff___path___js_onRequest],
    },
  {
      routePath: "/manifests/:path*",
      mountPath: "/manifests",
      method: "",
      middlewares: [],
      modules: [__manifests___path___js_onRequest],
    },
  {
      routePath: "/",
      mountPath: "/",
      method: "",
      middlewares: [___middleware_js_onRequest],
      modules: [],
    },
  ]