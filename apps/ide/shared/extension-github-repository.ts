export {
  GitHubExtensionPublisherSchema as githubPublisherSchema,
  type GitHubExtensionPublisher as GitHubPublisher,
} from '@webrad/project-model';

export interface GitHubRepository {
  readonly id: number;
  readonly name: string;
  readonly fullName: string;
  readonly private: boolean;
}
