import { PathResponse, SectionResponse, SubjectResponse } from '../models/api.models';
import { LearningPath, Section, Subject } from '../models/models';

export const mockLearningPaths: LearningPath[] = [{
  id: 'preview-ai', name: 'AI',
  description: 'Build practical AI systems, from data preparation to reliable model evaluation.',
  progressPercentage: 30, isFinalBossDefeated: false, githubRepositoryUrl: null,
  finalBossQuestion: 'Build and publish a complete ML pipeline on GitHub that includes data preparation, model training, evaluation metrics, and a REST API endpoint for inference.',
  skills: [
    { id: 'preview-ai:statistics', name: 'Statistics', description: 'Interpret data and uncertainty.', tier: 1, isVerified: true },
    { id: 'preview-ai:data-wrangling', name: 'Data Wrangling', description: 'Prepare datasets for modeling.', tier: 1, isVerified: true },
    { id: 'preview-ai:machine-learning', name: 'Machine Learning', description: 'Train and assess models.', tier: 2, isVerified: false },
    { id: 'preview-ai:clustering', name: 'Clustering', description: 'Group unlabeled examples.', tier: 2, isVerified: false },
    { id: 'preview-ai:model-evaluation', name: 'Model Evaluation', description: 'Measure generalization.', tier: 2, isVerified: false },
    { id: 'preview-ai:regularization', name: 'Regularization', description: 'Control overfitting.', tier: 3, isVerified: false },
    { id: 'preview-ai:ai-architecture', name: 'AI Architecture', description: 'Design reliable AI systems.', tier: 4, isVerified: false },
  ],
  subjects: [{
    id: 'preview-ml', name: 'Machine Learning',
    description: 'Learn supervised and unsupervised learning, feature engineering and model evaluation.',
    weight: 60, skillIds: ['preview-ai:statistics', 'preview-ai:data-wrangling', 'preview-ai:machine-learning', 'preview-ai:clustering', 'preview-ai:model-evaluation', 'preview-ai:regularization'],
    progressPercentage: 40, audioVerificationUrl: null, isAudioVerified: false, isSemiFinalBossDefeated: false,
    semiFinalBossQuestion: 'Implement a classifier from scratch on a real dataset, compare at least three algorithms, and explain why the winner generalizes better using cross-validation results.',
    audioTopicPrompt: 'Explain the bias-variance tradeoff and how regularization techniques mitigate overfitting in practice.',
    sections: [
      { id: 'preview-supervised', name: 'Supervised Learning', description: 'Regression and classification with labeled data.', weight: 40,
        skillIds: ['preview-ai:machine-learning'], resources: [{ id: 'preview-video', title: 'Supervised learning overview',
          type: 'video', url: 'https://www.youtube.com/watch?v=ukzFI9rgwfU', metaText: 'YouTube' }],
        isCompleted: true, audioVerificationUrl: null, isAudioVerified: false, isQuizVerified: false,
        challengeQuestion: 'Given a dataset with imbalanced classes, which evaluation metric would you choose and why? Implement a solution that addresses the class imbalance.',
        audioTopicPrompt: 'Discuss the differences between regression and classification, including when to use each approach.' },
      { id: 'preview-unsupervised', name: 'Unsupervised Learning', description: 'Clustering without labels.', weight: 25,
        skillIds: ['preview-ai:clustering'], resources: [{ id: 'preview-clustering-guide', title: 'Clustering guide',
          type: 'link', url: 'https://scikit-learn.org/stable/modules/clustering.html', metaText: 'scikit-learn' }],
        isCompleted: false, audioVerificationUrl: null, isAudioVerified: false, isQuizVerified: false,
        challengeQuestion: 'Compare K-Means and DBSCAN clustering algorithms. When would you choose one over the other? Demonstrate with code on a dataset of your choice.' },
      { id: 'preview-evaluation', name: 'Model Evaluation', description: 'Metrics and cross-validation.', weight: 35,
        skillIds: ['preview-ai:model-evaluation'], resources: [{ id: 'preview-metrics-guide', title: 'Model evaluation guide',
          type: 'link', url: 'https://scikit-learn.org/stable/modules/model_evaluation.html', metaText: 'scikit-learn' }],
        isCompleted: false, audioVerificationUrl: null, isAudioVerified: false, isQuizVerified: false,
        challengeQuestion: 'Explain the difference between validation set evaluation and k-fold cross-validation. Why might cross-validation give a more reliable estimate of model performance?' },
    ],
  }, {
    id: 'preview-ai-systems', name: 'AI Systems', description: 'Design, deploy and monitor reliable AI applications.',
    weight: 40, skillIds: ['preview-ai:ai-architecture', 'preview-ai:regularization'], progressPercentage: 15,
    audioVerificationUrl: null, isAudioVerified: false, isSemiFinalBossDefeated: false,
    semiFinalBossQuestion: 'Design a production-ready ML system architecture that handles model versioning, A/B testing, and automated retraining triggers.',
    audioTopicPrompt: 'Describe the key components of an MLOps pipeline and how they ensure model reliability in production.',
    sections: [
      { id: 'preview-ai-design', name: 'System Design', description: 'Plan the data and inference pipeline.',
        weight: 60, skillIds: ['preview-ai:ai-architecture'], resources: [{ id: 'preview-design-guide',
          title: 'ML system design guide', type: 'link', url: 'https://developers.google.com/machine-learning/guides/rules-of-ml',
          metaText: 'Google for Developers' }], isCompleted: false, isAudioVerified: false, isQuizVerified: false,
        challengeQuestion: 'Design a data pipeline that handles feature engineering, data validation, and automated model training. What are the key failure points and how would you handle them?' },
      { id: 'preview-ai-monitoring', name: 'Monitoring', description: 'Detect drift and operational issues.',
        weight: 40, skillIds: ['preview-ai:regularization'], resources: [],
        isCompleted: false, isAudioVerified: false, isQuizVerified: false,
        challengeQuestion: 'What is data drift and concept drift? How would you detect and respond to each in a production ML system?' }
    ],
  }],
}];
export const mockSubjects: Subject[] = mockLearningPaths.flatMap(path => path.subjects);
export const mockSections: Section[] = mockSubjects.flatMap(subject => subject.sections);

// Preview data is used only when the curriculum API returns no entries.
export const previewPaths: PathResponse[] = [{
  id: 'preview-ai', code: 'AI', displayName: 'AI',
  description: 'Build practical AI systems, from data preparation to reliable model evaluation.',
}];

export const previewSubjects: SubjectResponse[] = [{
  id: 'preview-ml', pathId: 'preview-ai', name: 'Machine Learning', pathPlacement: 'INSIDE',
  fusion: null, difficulty: 'INTERMEDIATE', studyHours: 24, weight: 30, orderIndex: 0,
  description: 'Learn supervised and unsupervised learning, feature engineering and model evaluation.',
  skills: [
    { name: 'Statistics', tier: 'BASIC', description: 'Interpret data and uncertainty.' },
    { name: 'Data Wrangling', tier: 'BASIC', description: 'Prepare datasets for modeling.' },
    { name: 'Machine Learning', tier: 'INTERMEDIATE', description: 'Train and assess models.' },
    { name: 'Decision Trees', tier: 'INTERMEDIATE', description: 'Build tree-based predictors.' },
    { name: 'Clustering', tier: 'INTERMEDIATE', description: 'Group unlabeled examples.' },
    { name: 'Feature Engineering', tier: 'INTERMEDIATE', description: 'Build useful model inputs.' },
    { name: 'Model Evaluation', tier: 'INTERMEDIATE', description: 'Measure real-world generalization.' },
    { name: 'Regularization', tier: 'ADVANCED', description: 'Control overfitting.' },
  ],
}, {
  id: 'preview-ai-systems', pathId: 'preview-ai', name: 'AI Systems', pathPlacement: 'INSIDE',
  fusion: null, difficulty: 'ADVANCED', studyHours: 32, weight: 40, orderIndex: 1,
  description: 'Design, deploy and monitor reliable AI applications.',
  skills: [{ name: 'AI Architecture', tier: 'ARCHITECT', description: 'Design reliable AI systems.' },
    { name: 'Regularization', tier: 'ADVANCED', description: 'Control overfitting.' }],
}];

export const previewSections: SectionResponse[] = [
  {
    id: 'preview-supervised', subjectId: 'preview-ml', sectionOrder: 1, orderIndex: 0,
    sectionName: 'Supervised Learning', skillKey: 'machine-learning', skillName: 'Machine Learning',
    description: 'Regression and classification: fitting models to labeled data and reading their errors.',
    weight: 40, cleared: false,
    resourceUrls: ['https://www.youtube.com/watch?v=ukzFI9rgwfU'],
  },
  {
    id: 'preview-unsupervised', subjectId: 'preview-ml', sectionOrder: 2, orderIndex: 1,
    sectionName: 'Unsupervised Learning', skillKey: 'clustering', skillName: 'Clustering',
    description: 'Clustering and dimensionality reduction when there are no labels to learn from.',
    weight: 25, cleared: false, resourceUrls: [],
  },
  {
    id: 'preview-evaluation', subjectId: 'preview-ml', sectionOrder: 3, orderIndex: 2,
    sectionName: 'Model Evaluation', skillKey: 'model-evaluation', skillName: 'Model Evaluation',
    description: 'Metrics, cross-validation and spotting leakage or overfitting.',
    weight: 35, cleared: false, resourceUrls: [],
  },
];