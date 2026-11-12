export type SkillTier = 1 | 2 | 3 | 4;
export type ResourceType = 'video' | 'pdf' | 'link' | 'playlist';

export interface Skill {
  id: string;
  name: string;
  description: string;
  tier: SkillTier;
  isVerified: boolean;
}

export interface Resource {
  id: string;
  title: string;
  type: ResourceType;
  url: string;
  metaText?: string;
  playlistItems?: { title: string; duration: string }[];
}

export interface Section {
  id: string;
  name: string;
  description: string;
  weight: number;
  skillIds?: string[];
  resources: Resource[];
  
  // The challenges displayed when the section loads
  challengeQuestion: string;        // The hard question for the written/code quiz
  audioTopicPrompt?: string;        // The topic for the section-level audio brief (if any)
  
  // State
  isCompleted: boolean;
  audioVerificationUrl?: string | null; 
  isAudioVerified: boolean;             
  isQuizVerified: boolean;              
}

export interface Subject {
  id: string;
  name: string;
  description: string;
  weight: number;
  skillIds: string[];
  sections: Section[];
  progressPercentage: number; 
  
  // Subject-level challenges
  semiFinalBossQuestion: string;    // The prompt/question for the Semi-Final Boss
  audioTopicPrompt: string;         // The specific topic for the 10-15 min audio brief
  
  // State
  audioVerificationUrl?: string | null; 
  isAudioVerified: boolean;             
  isSemiFinalBossDefeated: boolean;     
}

export interface LearningPath {
  id: string;
  name: string;
  description: string;
  skills: Skill[];
  subjects: Subject[];
  progressPercentage: number; 
  
  // Path-level capstone challenge
  finalBossQuestion: string;        // The requirements for the GitHub project submission
  
  // State
  githubRepositoryUrl?: string | null;  
  isFinalBossDefeated: boolean;         
}