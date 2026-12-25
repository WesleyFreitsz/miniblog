import type { Routes } from '@angular/router';
import { signedIn } from './core/auth';
import { PostList } from './posts/post-list';
import type { Editor } from './writing/editor';

const editorRoute = {
  loadComponent: () => import('./writing/editor').then((module) => module.Editor),
  canActivate: [signedIn],
  canDeactivate: [(editor: Editor) => editor.canLeave()],
  title: 'Escrever | MiniBlog',
};

const loadAccount = () => import('./account/account').then((module) => module.Account);

export const routes: Routes = [
  { path: '', component: PostList },
  { path: 'tag/:tag', component: PostList },
  { path: 'autor/:handle', component: PostList },
  { path: 'texto/:slug', loadComponent: () => import('./posts/post-page').then((module) => module.PostPage) },
  { path: 'entrar', loadComponent: loadAccount, title: 'Entrar | MiniBlog' },
  {
    path: 'criar-conta',
    loadComponent: loadAccount,
    data: { creating: true },
    title: 'Criar conta | MiniBlog',
  },
  {
    path: 'meus-textos',
    loadComponent: () => import('./writing/my-posts').then((module) => module.MyPosts),
    canActivate: [signedIn],
    title: 'Meus textos | MiniBlog',
  },
  { path: 'escrever', ...editorRoute },
  { path: 'escrever/:id', ...editorRoute },
  {
    path: '**',
    loadComponent: () => import('./shared/not-found').then((module) => module.NotFound),
    title: 'Página não encontrada | MiniBlog',
  },
];
