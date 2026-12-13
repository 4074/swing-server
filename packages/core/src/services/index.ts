/**
 * Aggregated service exports used by controllers.
 *
 * Service modules import each other through their direct paths (e.g.
 * `import * as PoetryService from './poetry'`) to keep the module graph acyclic.
 */

export * as AdminService from './admin'
export * as AuthorService from './author'
export * as CategoryService from './category'
export * as ChatService from './chat'
export * as CollectionService from './collection'
export * as FakeService from './fake'
export * as HomeService from './home'
export * as MineService from './mine'
export * as NearbyService from './nearby'
export * as NotifyService from './notify'
export * as PickupService from './pickup'
export * as PoetryActionService from './poetry-action'
export * as PoetryFavoriteService from './poetry-favorite'
export * as PoetryInfoService from './poetry-info'
export * as PoetryModifyService from './poetry-modify'
export * as PoetryService from './poetry'
export * as PostService from './post'
export * as UserFollowService from './user-follow'
export * as UserService from './user'
