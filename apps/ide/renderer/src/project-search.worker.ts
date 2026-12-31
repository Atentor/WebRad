import { searchProject, type SearchRequest } from './project-search';

self.onmessage = (event: MessageEvent<SearchRequest>) => {
  self.postMessage(searchProject(event.data));
};
