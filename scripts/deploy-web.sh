#!/bin/bash
set -e

echo "Building Expo web app..."
EXPO_PUBLIC_AI_MODE=proxy \
  EXPO_PUBLIC_BACKEND_URL=https://kaoyan-vocab-app.vercel.app \
  npx expo export -p web

echo '{"rewrites":[{"source":"/(.*)","destination":"/index.html"}]}' > dist/vercel.json

mkdir -p dist/.vercel
echo '{"projectId":"prj_6fAtwumAp4zx1VlkY8U57aeMDQfJ","orgId":"team_tno530Nig8dOTSmVfn2NXgyN","projectName":"kaoyan-vocab-web"}' > dist/.vercel/project.json

echo "Deploying to Vercel..."
npx vercel dist/ --prod

echo ""
echo "Done! https://kaoyan-vocab-web.vercel.app"
