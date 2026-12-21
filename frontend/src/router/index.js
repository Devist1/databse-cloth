import { createRouter, createWebHistory } from 'vue-router';
import ClosetView from '../views/ClosetView.vue';
import GarmentDetailView from '../views/GarmentDetailView.vue';
import GarmentFormView from '../views/GarmentFormView.vue';
import LookbookView from '../views/LookbookView.vue';
import OutfitBuilderView from '../views/OutfitBuilderView.vue';

const routes = [
  { path: '/', redirect: '/closet' },
  { path: '/closet', name: 'closet', component: ClosetView },
  { path: '/clothes/new', name: 'garment-new', component: GarmentFormView },
  { path: '/clothes/:id', name: 'garment-detail', component: GarmentDetailView },
  { path: '/clothes/:id/edit', name: 'garment-edit', component: GarmentFormView },
  { path: '/lookbook', name: 'lookbook', component: LookbookView },
  { path: '/outfits/new', name: 'outfit-new', component: OutfitBuilderView },
  { path: '/outfits/:id/edit', name: 'outfit-edit', component: OutfitBuilderView }
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  }
});

export default router;
