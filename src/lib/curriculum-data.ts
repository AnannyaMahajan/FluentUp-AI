import {
  AccentTarget,
  DailyTopic,
  EnglishLevel,
  RoleplayScenario,
} from "@/types";

export const DAILY_TOPICS: DailyTopic[] = [
  {
    id: "your-day",
    title: "Unpacking Your Day & Energy",
    subtitle: "Share highlights, small wins, and how you're feeling right now",
    category: "Everyday Life",
    starterQuestion:
      "Hey! It is really nice to talk with you today. How was your day? Did you do anything interesting?",
    situations: [
      "Describing your daily routine naturally without sounding repetitive",
      "Explaining why you feel energized or tired using natural connectors",
      "Sharing something small you're looking forward to tonight",
    ],
    suggestedVocab: ["productive", "wind down", "overwhelmed", "catch up", "highlight"],
  },
  {
    id: "favourite-movie",
    title: "Stories, Movies & Shows You Love",
    subtitle: "Describe plots, characters, and why a film stuck with you",
    category: "Entertainment & Culture",
    starterQuestion:
      "Hey! Let's talk about something fun today. What is a movie or show you watched recently and really liked?",
    situations: [
      "Summarizing a plot without giving away spoilers",
      "Describing why a character felt relatable or compelling",
      "Recommending a movie to a friend naturally",
    ],
    suggestedVocab: ["compelling", "plot twist", "relatable", "binge-watch", "underrated"],
  },
  {
    id: "tech-and-ai",
    title: "Technology, AI & Our Everyday Lives",
    subtitle: "Explore how smart tools are changing work, study, and creativity",
    category: "Technology & AI",
    starterQuestion:
      "Hey! I have an easy question for you today. Which mobile app or AI tool do you use the most every day?",
    situations: [
      "Explaining how a tool saves you time",
      "Weighing pros and cons of relying on technology",
      "Predicting how jobs or studying might look in five years",
    ],
    suggestedVocab: ["streamline", "game-changer", "rely on", "intuitive", "drawback"],
  },
  {
    id: "college-life",
    title: "Campus, Studies & Student Life",
    subtitle: "Talk about assignments, friendships, deadlines, and learning",
    category: "Education & Campus",
    starterQuestion:
      "Hey! How are your classes or daily tasks going this week? Are you very busy right now?",
    situations: [
      "Talking about balancing coursework and personal time",
      "Describing a favourite subject, mentor, or group project",
      "Explaining how you handle last-minute exam or assignment stress",
    ],
    suggestedVocab: ["juggle", "deadline", "collaborate", "burnout", "hands-on"],
  },
  {
    id: "travelling-abroad",
    title: "Dream Trips & Travelling Abroad",
    subtitle: "Imagine exploring a new country, culture, and local food",
    category: "Travel & Adventure",
    starterQuestion:
      "Imagine you just won a two-week ticket to visit anywhere in the world next month! Where would you fly first, and why?",
    situations: [
      "Describing why a destination appeals to you",
      "Navigating an airport, hotel check-in, or asking locals for hidden gems",
      "Handling unexpected travel hiccups calmly",
    ],
    suggestedVocab: ["itinerary", "immerse", "off the beaten path", "jet lag", "must-see"],
  },
  {
    id: "job-interview-prep",
    title: "Career Stories & Interview Confidence",
    subtitle: "Practice talking about your strengths, projects, and ambitions",
    category: "Career & Interviews",
    starterQuestion:
      "Let's warm up your professional storytelling today! If someone at your dream company asked, 'What kind of work excites you the most?', how would you answer?",
    situations: [
      "Introducing yourself crisply in under 60 seconds",
      "Sharing a real challenge you solved using clear structure",
      "Talking about areas you're actively learning without underselling yourself",
    ],
    suggestedVocab: ["initiative", "problem-solving", "adaptable", "track record", "impact"],
  },
  {
    id: "current-trends",
    title: "Current Trends & Modern Habits",
    subtitle: "Discuss remote work, fitness trends, short-form video, and lifestyle shifts",
    category: "Society & Trends",
    starterQuestion:
      "Hey! Have you noticed any new trend lately — maybe on social media, at work, or among friends — that everyone seems to be talking about?",
    situations: [
      "Sharing balanced opinions on popular habits",
      "Agreeing partially while adding nuance",
      "Comparing how habits have changed over the past few years",
    ],
    suggestedVocab: ["momentum", "double-edged sword", "mindful", "sustainable", "hype"],
  },
  {
    id: "future-goals",
    title: "Your Future Goals & Next Chapter",
    subtitle: "Articulate where you're headed and the habits getting you there",
    category: "Personal Growth",
    starterQuestion:
      "Let's zoom out a little today! Picture yourself one year from right now — what's one skill or milestone you'd love to look back and be proud of?",
    situations: [
      "Talking about short-term vs long-term ambitions",
      "Explaining obstacles and how you plan to work around them",
      "Reflecting on progress you've already made",
    ],
    suggestedVocab: ["milestone", "stepping stone", "consistent", "prioritize", "aspire"],
  },
  {
    id: "friendly-debate",
    title: "Friendly Debate: Perspective & Persuasion",
    subtitle: "Defend a viewpoint clearly, politely, and persuasively",
    category: "Critical Thinking",
    starterQuestion:
      "Up for a friendly debate today? Here's a fun question: Is it better to be really great at one specific skill, or pretty good at many different things?",
    situations: [
      "Structuring an argument with clear examples",
      "Pushing back politely when someone disagrees",
      "Summarizing your point persuasively",
    ],
    suggestedVocab: ["perspective", "on the flip side", "valid point", "versatile", "convincing"],
  },
  {
    id: "stranger-conversations",
    title: "Effortless Small Talk with New People",
    subtitle: "Break the ice, keep conversations flowing, and sound warm",
    category: "Social Confidence",
    starterQuestion:
      "Imagine we just met in line for coffee at a tech meetup or campus event! What's your go-to way to start a friendly conversation with someone new?",
    situations: [
      "Opening a conversation naturally without awkwardness",
      "Asking open-ended follow-up questions that make people light up",
      "Wrapping up a chat warmly and staying in touch",
    ],
    suggestedVocab: ["break the ice", "hit it off", "common ground", "approachable", "keep in touch"],
  },
];

export const ROLEPLAY_SCENARIOS: RoleplayScenario[] = [
  {
    id: "job-interview",
    title: "Job Interview Simulation",
    category: "Career",
    aiRole: "Hiring Manager at a modern tech & product company",
    userRole: "Candidate interviewing for your target role",
    difficulty: "Intermediate",
    description:
      "Practice answering behavioral and situational questions clearly, highlighting achievements without rambling.",
    openingLine:
      "Hi! Thanks so much for joining me today. To kick things off, could you tell me a little bit about yourself and what drew you to this role?",
    objectives: [
      "Give a concise, engaging 45-second introduction",
      "Share a concrete example of solving a problem or finishing a tough project",
      "Ask one thoughtful question about the team or role",
    ],
    usefulPhrases: [
      "What really excited me about this opportunity is...",
      "A great example of that was when I worked on...",
      "As a result, we were able to...",
    ],
    iconName: "Briefcase",
    accentColor: "indigo",
  },
  {
    id: "college-presentation",
    title: "College Presentation & Q&A",
    category: "Academic",
    aiRole: "Curious Professor & Seminar Audience Member",
    userRole: "Presenter pitching your capstone or seminar topic",
    difficulty: "Intermediate",
    description:
      "Deliver your key idea clearly and handle spontaneous audience follow-up questions with poise.",
    openingLine:
      "Welcome to the podium! Whenever you're ready, give us a quick overview of your presentation topic and why it matters.",
    objectives: [
      "Hook the listener with a clear opening statement",
      "Explain a complex concept in plain, accessible English",
      "Handle a challenging follow-up question calmly",
    ],
    usefulPhrases: [
      "Today I'd like to walk you through...",
      "That's a great question — let me break that down.",
      "To put that into perspective...",
    ],
    iconName: "GraduationCap",
    accentColor: "violet",
  },
  {
    id: "group-discussion",
    title: "Group Discussion (GD) Round",
    category: "Academic & Career",
    aiRole: "Fellow Panelist & Moderator in a Campus GD",
    userRole: "Participant contributing balanced, articulate points",
    difficulty: "Upper Intermediate",
    description:
      "Practice entering a fast-moving discussion politely, building on others' points, and disagreeing respectfully.",
    openingLine:
      "Alright everyone, today's discussion topic is whether hybrid work and hybrid learning help or hurt teamwork. I personally think remote flexibility makes people happier — what's your take?",
    objectives: [
      "Acknowledge the previous speaker's point before adding yours",
      "Introduce a fresh angle backed by a real-world example",
      "Disagree or add nuance politely without interrupting harshly",
    ],
    usefulPhrases: [
      "Building on what you just mentioned...",
      "I see where you're coming from, though another angle to consider is...",
      "If we look at how this plays out in practice...",
    ],
    iconName: "Users",
    accentColor: "cyan",
  },
  {
    id: "ordering-food",
    title: "Ordering Food at a Restaurant",
    category: "Everyday Life",
    aiRole: "Friendly Server at a Busy Bistro",
    userRole: "Diner asking for recommendations and customizing an order",
    difficulty: "Beginner",
    description:
      "Order naturally, ask about ingredients or dietary preferences, and handle polite restaurant small talk.",
    openingLine:
      "Good evening! Welcome in. Have you had a chance to look over the menu, or can I tell you about tonight's specials?",
    objectives: [
      "Ask for a recommendation or clarify an ingredient",
      "Order a main dish and drink politely using 'Could I get...' or 'I'll go with...'",
      "Make a small customization request naturally",
    ],
    usefulPhrases: [
      "What would you recommend if I'm in the mood for something light?",
      "I'll go with the..., please. Could I get that on the side?",
      "Could we grab the check whenever you get a chance?",
    ],
    iconName: "Utensils",
    accentColor: "amber",
  },
  {
    id: "travelling-abroad",
    title: "Travelling Abroad: Airport & Hotel",
    category: "Travel",
    aiRole: "International Hotel Concierge / Airline Desk Agent",
    userRole: "International Traveller resolving a booking & exploring the city",
    difficulty: "Elementary",
    description:
      "Check into a hotel early, resolve a minor reservation mix-up smoothly, and ask for local transit tips.",
    openingLine:
      "Hello and welcome to The Grand Harbor Hotel! How was your flight in today, and how can I help you get settled?",
    objectives: [
      "Check in and politely ask if early check-in or luggage storage is available",
      "Clarify wifi/breakfast details",
      "Ask for the easiest local way to reach downtown",
    ],
    usefulPhrases: [
      "I have a reservation under the name...",
      "Would it be possible to store my luggage until the room is ready?",
      "What's the easiest way to get to the city center from here?",
    ],
    iconName: "Plane",
    accentColor: "sky",
  },
  {
    id: "talking-to-new-people",
    title: "Talking to New People at an Event",
    category: "Social",
    aiRole: "Friendly Designer You Just Met at a Community Meetup",
    userRole: "Attendee striking up an effortless, genuine conversation",
    difficulty: "Elementary",
    description:
      "Move past one-word answers, ask engaging follow-up questions, and keep friendly energy going.",
    openingLine:
      "Hey! Pretty lively turnout here tonight, right? Is this your first time coming to one of these meetups?",
    objectives: [
      "Respond warmly and share a bit of context beyond 'yes' or 'no'",
      "Ask an open-ended question to learn about the other person",
      "Find a shared interest naturally",
    ],
    usefulPhrases: [
      "Yeah, the energy here is great! Actually, I decided to come because...",
      "How about you — what kind of projects are you working on lately?",
      "Oh no way, I've been getting into that too!",
    ],
    iconName: "Sparkles",
    accentColor: "pink",
  },
  {
    id: "professional-meeting",
    title: "Professional Team Standup & Sync",
    category: "Workplace",
    aiRole: "Product Lead Chairing the Weekly Sync",
    userRole: "Team Member sharing progress, blockers, and next steps",
    difficulty: "Intermediate",
    description:
      "Give crisp status updates, flag a realistic timeline risk early, and propose a constructive solution.",
    openingLine:
      "Morning! Glad we could sync up quickly. How are things progressing on your end this week, and are you running into any blockers?",
    objectives: [
      "Summarize completed work clearly and concisely",
      "Flag one bottleneck or delay without sounding defensive",
      "Propose a clear next step or timeline adjustment",
    ],
    usefulPhrases: [
      "Here's a quick rundown of where things stand...",
      "One heads-up: we hit a slight snag with..., so I'm proposing we...",
      "By Friday, we should be on track to wrap up...",
    ],
    iconName: "Presentation",
    accentColor: "emerald",
  },
  {
    id: "public-speaking",
    title: "Public Speaking: 2-Minute Inspire Talk",
    category: "Leadership",
    aiRole: "Supportive Speaking Coach & Live Audience Host",
    userRole: "Speaker delivering a memorable short story or idea",
    difficulty: "Advanced",
    description:
      "Practice vocal pacing, impactful pauses, storytelling hooks, and strong takeaways.",
    openingLine:
      "The stage is yours! Share a short 60-to-90 second talk about a lesson you learned the hard way — I'll listen closely to your pacing, clarity, and impact.",
    objectives: [
      "Open with a vivid question or short personal moment",
      "Use deliberate pauses instead of filler words ('um', 'like')",
      "Land on a memorable one-sentence takeaway",
    ],
    usefulPhrases: [
      "Have you ever noticed how...",
      "That was the exact moment I realized...",
      "If there's one takeaway I want to leave you with today, it's...",
    ],
    iconName: "Mic",
    accentColor: "rose",
  },
  {
    id: "casual-conversation",
    title: "Casual Coffee Catch-Up with a Friend",
    category: "Everyday Life",
    aiRole: "Close English-Speaking Friend Catching Up Over Coffee",
    userRole: "Friend chatting naturally about weekend plans and life updates",
    difficulty: "Beginner",
    description:
      "Use everyday idioms, contractions, and relaxed rhythm just like chatting with a good friend.",
    openingLine:
      "Hey! Feels like it's been ages since we properly caught up. How have things been with you this week?",
    objectives: [
      "Use natural contractions ('I've been', 'I'm gonna', 'That's awesome')",
      "Share a quick story from your week",
      "Make casual plans or ask about their weekend",
    ],
    usefulPhrases: [
      "Honestly, this week flew by!",
      "I've been meaning to tell you about...",
      "What are you up to this weekend?",
    ],
    iconName: "Coffee",
    accentColor: "orange",
  },
  {
    id: "asking-questions",
    title: "Asking Questions Confidently",
    category: "Confidence",
    aiRole: "Senior Mentor / Workshop Speaker",
    userRole: "Learner asking clarifying and insightful questions without hesitation",
    difficulty: "Intermediate",
    description:
      "Overcome the fear of asking for clarification in meetings, lectures, or unfamiliar situations.",
    openingLine:
      "So to wrap up, we'll migrate the entire workflow in two phases starting Monday, assuming everyone aligns on the handoff checklist. Any questions before we move on?",
    objectives: [
      "Politely jump in and ask for clarification on an unclear detail",
      "Paraphrase to confirm your understanding ('Just to make sure I follow...')",
      "Ask a constructive 'what if' edge-case question",
    ],
    usefulPhrases: [
      "Could I jump in with a quick question about...?",
      "Just to make sure we're on the same page, does that mean...?",
      "How should we handle it if...?",
    ],
    iconName: "HelpCircle",
    accentColor: "teal",
  },
];

export interface CuratedVocabSeed {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaning: string;
  exampleSentence: string;
  everydayUsage: string;
  synonyms: string[];
  speakingChallenge: string;
  category: string;
  minLevel: EnglishLevel;
}

export const VOCABULARY_BANK: CuratedVocabSeed[] = [
  {
    word: "overwhelmed",
    phonetic: "/ˌoʊ.vɚˈwelmd/",
    partOfSpeech: "adjective",
    meaning: "Feeling like you have too many things to handle at once.",
    exampleSentence: "I felt a bit overwhelmed on Monday with three deadlines due together.",
    everydayUsage: "Great alternative to saying 'very stressed' or 'having too much tension' in college or work chats.",
    synonyms: ["swamped", "snowed under", "stretched thin"],
    speakingChallenge: "Tell me about a time recently when you felt slightly overwhelmed and what helped you.",
    category: "Everyday & Work",
    minLevel: "Beginner",
  },
  {
    word: "figure out",
    phonetic: "/ˈfɪɡ.jɚ aʊt/",
    partOfSpeech: "phrasal verb",
    meaning: "To understand something or find a solution to a problem after thinking about it.",
    exampleSentence: "Give me ten minutes and I'll figure out why the code isn't running.",
    everydayUsage: "Native speakers use 'figure out' constantly instead of formal words like 'solve' or 'determine'.",
    synonyms: ["work out", "sort out", "resolve"],
    speakingChallenge: "Say one sentence about something you are trying to figure out this week.",
    category: "Conversational",
    minLevel: "Beginner",
  },
  {
    word: "catch up",
    phonetic: "/kætʃ ʌp/",
    partOfSpeech: "phrasal verb",
    meaning: "To talk to someone you haven't spoken to recently, or to finish delayed tasks.",
    exampleSentence: "Let's grab coffee this Friday and catch up properly!",
    everydayUsage: "Used both socially ('catch up with friends') and for tasks ('catch up on sleep/lectures').",
    synonyms: ["reconnect", "get up to speed"],
    speakingChallenge: "Say a sentence inviting a friend to catch up this weekend.",
    category: "Social",
    minLevel: "Beginner",
  },
  {
    word: "straightforward",
    phonetic: "/ˌstreɪtˈfɔːr.wɚd/",
    partOfSpeech: "adjective",
    meaning: "Easy to understand or simple to do, without hidden complications.",
    exampleSentence: "Setting up the new project was surprisingly straightforward.",
    everydayUsage: "A much more natural professional word than 'very easy' or 'not complicated'.",
    synonyms: ["clear-cut", "uncomplicated", "simple"],
    speakingChallenge: "Describe a task or recipe you find pretty straightforward.",
    category: "Professional",
    minLevel: "Elementary",
  },
  {
    word: "proactive",
    phonetic: "/ˌproʊˈæk.tɪv/",
    partOfSpeech: "adjective",
    meaning: "Taking action ahead of time instead of waiting for problems to happen.",
    exampleSentence: "Being proactive with revision saved me from cramming the night before exams.",
    everydayUsage: "High-impact word in interviews, standups, and performance reviews.",
    synonyms: ["forward-looking", "self-starting", "prepared"],
    speakingChallenge: "Share one way you try to be proactive in your studies or work.",
    category: "Interviews & Career",
    minLevel: "Intermediate",
  },
  {
    word: "wind down",
    phonetic: "/waɪnd daʊn/",
    partOfSpeech: "phrasal verb",
    meaning: "To relax gradually after a busy or tiring period.",
    exampleSentence: "I usually listen to podcasts at night to help me wind down.",
    everydayUsage: "Natural way to describe your evening routine instead of 'take rest'.",
    synonyms: ["unplug", "decompress", "relax"],
    speakingChallenge: "Say one sentence explaining how you like to wind down after a busy day.",
    category: "Everyday Life",
    minLevel: "Beginner",
  },
  {
    word: "articulate",
    phonetic: "/ɑːrˈtɪk.jə.lert/ (verb) · /ɑːrˈtɪk.jə.lət/ (adj)",
    partOfSpeech: "verb / adjective",
    meaning: "To express thoughts and ideas clearly and effectively in words.",
    exampleSentence: "Practicing out loud helps me articulate my ideas during interviews.",
    everydayUsage: "Notice the pronunciation shift: '-late' when used as a verb, '-lit' as an adjective!",
    synonyms: ["express clearly", "convey", "well-spoken"],
    speakingChallenge: "Use 'articulate' in a sentence about why you're practicing spoken English.",
    category: "Communication",
    minLevel: "Intermediate",
  },
  {
    word: "flexible",
    phonetic: "/ˈflek.sə.bəl/",
    partOfSpeech: "adjective",
    meaning: "Happy to adjust plans or schedules easily when things change.",
    exampleSentence: "My afternoon is pretty flexible, so feel free to pick a time that works for you.",
    everydayUsage: "Polite, collaborative word when scheduling meetings or making plans with friends.",
    synonyms: ["adaptable", "open", "accommodating"],
    speakingChallenge: "Tell someone politely that your schedule tomorrow is flexible.",
    category: "Workplace & Social",
    minLevel: "Beginner",
  },
  {
    word: "heads-up",
    phonetic: "/ˈhedz.ʌp/",
    partOfSpeech: "noun (informal)",
    meaning: "A friendly advance warning or early piece of information.",
    exampleSentence: "Just a quick heads-up — the 3 PM lecture moved to Room 204.",
    everydayUsage: "Extremely common in Slack messages, team calls, and campus conversations.",
    synonyms: ["early notice", "tip-off", "advance word"],
    speakingChallenge: "Give a polite heads-up about arriving five minutes late.",
    category: "Workplace & Campus",
    minLevel: "Elementary",
  },
  {
    word: "feasible",
    phonetic: "/ˈfiː.zə.bəl/",
    partOfSpeech: "adjective",
    meaning: "Practical and realistically possible to achieve within your time or budget.",
    exampleSentence: "Finishing the prototype by Friday seems feasible if we split the tasks.",
    everydayUsage: "Sounds sharp and thoughtful in project discussions instead of 'possible to do'.",
    synonyms: ["doable", "viable", "achievable"],
    speakingChallenge: "Say whether practicing English for 15 minutes every day feels feasible for you.",
    category: "Professional",
    minLevel: "Intermediate",
  },
  {
    word: "relatable",
    phonetic: "/rɪˈleɪ.tə.bəl/",
    partOfSpeech: "adjective",
    meaning: "Easy to understand or feel connected to because you've experienced the same thing.",
    exampleSentence: "The main character's awkward first day at work was so relatable.",
    everydayUsage: "Everyday favourite when talking about stories, comedians, creators, or shared struggles.",
    synonyms: ["familiar", "down-to-earth"],
    speakingChallenge: "Mention a movie, creator, or situation you find super relatable.",
    category: "Everyday Conversations",
    minLevel: "Elementary",
  },
  {
    word: "bottleneck",
    phonetic: "/ˈbɑː.təl.nek/",
    partOfSpeech: "noun",
    meaning: "One slow step or obstacle that holds up an entire process.",
    exampleSentence: "Waiting for design approval has been our biggest bottleneck this week.",
    everydayUsage: "Essential professional vocabulary for explaining project delays constructively.",
    synonyms: ["hold-up", "roadblock", "constraint"],
    speakingChallenge: "Describe one bottleneck that sometimes slows down your daily routine or work.",
    category: "Professional",
    minLevel: "Upper Intermediate",
  },
  {
    word: "on the same page",
    phonetic: "/ɑːn ðə seɪm peɪdʒ/",
    partOfSpeech: "idiom",
    meaning: "Having the same clear shared understanding of a plan or situation.",
    exampleSentence: "Before we wrap up, let's do a quick recap so we're all on the same page.",
    everydayUsage: "Friendly, non-confrontational way to double-check agreement in groups.",
    synonyms: ["aligned", "in agreement"],
    speakingChallenge: "Use 'on the same page' in a sentence as if you're finishing a group meeting.",
    category: "Idioms & Expressions",
    minLevel: "Elementary",
  },
  {
    word: "trade-off",
    phonetic: "/ˈtreɪd.ɔːf/",
    partOfSpeech: "noun",
    meaning: "A balance where gaining one advantage means giving up something else.",
    exampleSentence: "Living far from campus saves rent, though the trade-off is a longer commute.",
    everydayUsage: "Makes your opinions in interviews and discussions sound nuanced and mature.",
    synonyms: ["compromise", "give-and-take", "balance"],
    speakingChallenge: "Explain one trade-off between studying alone versus studying in a group.",
    category: "Interviews & Debates",
    minLevel: "Intermediate",
  },
  {
    word: "second nature",
    phonetic: "/ˌsek.ənd ˈneɪ.tʃɚ/",
    partOfSpeech: "idiom",
    meaning: "A skill or habit you've practiced so much that you do it effortlessly without overthinking.",
    exampleSentence: "Keep speaking a little every day and framing sentences will become second nature.",
    everydayUsage: "Encouraging idiom for describing mastery in driving, coding, sports, or languages.",
    synonyms: ["automatic", "instinctive", "effortless"],
    speakingChallenge: "Name one skill that already feels like second nature to you.",
    category: "Idioms & Expressions",
    minLevel: "Intermediate",
  },
  {
    word: "touch base",
    phonetic: "/tʌtʃ beɪs/",
    partOfSpeech: "idiom",
    meaning: "To briefly talk or check in with someone about progress or updates.",
    exampleSentence: "Let's touch base tomorrow afternoon once you've reviewed the draft.",
    everydayUsage: "Very natural workplace phrase for quick check-ins.",
    synonyms: ["check in", "sync up", "follow up"],
    speakingChallenge: "Ask a teammate to touch base with you tomorrow morning.",
    category: "Workplace",
    minLevel: "Intermediate",
  },
  {
    word: "compelling",
    phonetic: "/kəmˈpel.ɪŋ/",
    partOfSpeech: "adjective",
    meaning: "So interesting, strong, or convincing that it holds your full attention.",
    exampleSentence: "She made a really compelling argument for redesigning the onboarding flow.",
    everydayUsage: "Upgrades 'very good' or 'very interesting' when discussing stories, pitches, or ideas.",
    synonyms: ["persuasive", "gripping", "convincing"],
    speakingChallenge: "Describe a book, talk, or movie you found really compelling.",
    category: "Advanced Expression",
    minLevel: "Upper Intermediate",
  },
  {
    word: "play it by ear",
    phonetic: "/pleɪ ɪt baɪ ɪr/",
    partOfSpeech: "idiom",
    meaning: "To decide what to do as things happen rather than making a strict plan beforehand.",
    exampleSentence: "We're not sure when the rain will stop, so let's just play it by ear this evening.",
    everydayUsage: "Super natural when making relaxed weekend or travel plans.",
    synonyms: ["improvise", "go with the flow"],
    speakingChallenge: "Use 'play it by ear' in a casual sentence about weekend plans.",
    category: "Idioms & Expressions",
    minLevel: "Intermediate",
  },
  {
    word: "tangible",
    phonetic: "/ˈtæn.dʒə.bəl/",
    partOfSpeech: "adjective",
    meaning: "Clear, real, and measurable — something you can actually see or point to.",
    exampleSentence: "Recording short sessions gives you tangible proof that your fluency is growing.",
    everydayUsage: "Great word in interviews when talking about measurable results.",
    synonyms: ["concrete", "measurable", "visible"],
    speakingChallenge: "Mention one tangible result you want to achieve this month.",
    category: "Career & Growth",
    minLevel: "Upper Intermediate",
  },
  {
    word: "candid",
    phonetic: "/ˈkæn.dɪd/",
    partOfSpeech: "adjective",
    meaning: "Honest, open, and sincere, even about difficult topics.",
    exampleSentence: "I really appreciated my mentor's candid feedback on my presentation.",
    everydayUsage: "Polite, sophisticated way to say 'honest and direct' without sounding harsh.",
    synonyms: ["frank", "forthright", "sincere"],
    speakingChallenge: "Use 'candid' in a sentence about honest feedback.",
    category: "Professional",
    minLevel: "Advanced",
  },
  {
    word: "give it a shot",
    phonetic: "/ɡɪv ɪt ə ʃɑːt/",
    partOfSpeech: "idiom",
    meaning: "To try doing something, especially for the first time.",
    exampleSentence: "I've never cooked Thai curry before, so I'm going to give it a shot tonight!",
    everydayUsage: "Warm, upbeat conversational alternative to 'I will try to do it'.",
    synonyms: ["give it a go", "try it out"],
    speakingChallenge: "Tell me about a hobby or activity you'd love to give a shot.",
    category: "Everyday Conversations",
    minLevel: "Beginner",
  },
];

export interface CuratedUpgradeSeed {
  basicSentence: string;
  naturalSentence: string;
  alternativeSentence: string;
  contextTag: string;
  whyItWorks: string;
}

export const SENTENCE_UPGRADES_BANK: CuratedUpgradeSeed[] = [
  {
    basicSentence: "I am very happy.",
    naturalSentence: "I'm absolutely thrilled!",
    alternativeSentence: "That honestly made my day!",
    contextTag: "Excitement & Good News",
    whyItWorks: "Replaces flat 'very + adjective' with expressive energy and natural contraction.",
  },
  {
    basicSentence: "I don't know.",
    naturalSentence: "I'm not quite sure off the top of my head.",
    alternativeSentence: "I'm not 100% sure, let me double-check.",
    contextTag: "Polite Uncertainty",
    whyItWorks: "Sounds thoughtful, collaborative, and confident instead of abrupt.",
  },
  {
    basicSentence: "I am very tired.",
    naturalSentence: "I'm completely exhausted today.",
    alternativeSentence: "I'm totally wiped out after today.",
    contextTag: "Everyday Feelings",
    whyItWorks: "Native speakers use strong adjectives ('exhausted', 'wiped out') instead of 'very tired'.",
  },
  {
    basicSentence: "Wait for some time.",
    naturalSentence: "Give me just a moment.",
    alternativeSentence: "Bear with me for a second.",
    contextTag: "Conversations & Calls",
    whyItWorks: "'Wait for some time' sounds like a direct translation; 'Give me a moment' sounds warm and polite.",
  },
  {
    basicSentence: "I understand.",
    naturalSentence: "I see what you mean.",
    alternativeSentence: "That makes total sense.",
    contextTag: "Active Listening",
    whyItWorks: "Shows genuine engagement and empathy during a real conversation.",
  },
  {
    basicSentence: "Today I have many works to do.",
    naturalSentence: "I've got a lot on my plate today.",
    alternativeSentence: "I'm pretty swamped with tasks today.",
    contextTag: "Work & College",
    whyItWorks: "'Work' is uncountable in English (never 'many works'), and 'a lot on my plate' is a great idiom!",
  },
  {
    basicSentence: "Can you repeat again?",
    naturalSentence: "Sorry, could you run that by me one more time?",
    alternativeSentence: "I didn't quite catch that — could you say that again?",
    contextTag: "Meetings & Calls",
    whyItWorks: "Avoids the redundant 'repeat again' and asks for clarification smoothly.",
  },
  {
    basicSentence: "According to me, this idea is good.",
    naturalSentence: "The way I see it, this is a solid approach.",
    alternativeSentence: "Personally, I think this idea has a lot of potential.",
    contextTag: "Sharing Opinions",
    whyItWorks: "In natural English we don't say 'According to me' — use 'In my view' or 'The way I see it'.",
  },
  {
    basicSentence: "I will revert back to you tomorrow.",
    naturalSentence: "I'll get back to you on this tomorrow.",
    alternativeSentence: "I'll follow up with you first thing tomorrow.",
    contextTag: "Professional Communication",
    whyItWorks: "'Get back to you' or 'follow up' is crisp, natural international business English.",
  },
  {
    basicSentence: "What is your good name?",
    naturalSentence: "Sorry, I didn't catch your name — I'm Alex!",
    alternativeSentence: "May I ask your name?",
    contextTag: "Introductions",
    whyItWorks: "Introducing yourself or asking 'May I ask your name?' works smoothly everywhere internationally.",
  },
  {
    basicSentence: "I am having a doubt in this topic.",
    naturalSentence: "I have a quick question about this part.",
    alternativeSentence: "Could you clarify one thing about this topic for me?",
    contextTag: "Campus & Meetings",
    whyItWorks: "In global English, 'doubt' implies distrust; 'question' or 'something to clarify' is what you want!",
  },
  {
    basicSentence: "Let's discuss about the project.",
    naturalSentence: "Let's talk through the project details.",
    alternativeSentence: "Let's go over the project plan together.",
    contextTag: "Grammar + Natural Flow",
    whyItWorks: "'Discuss' never takes 'about' — or use phrasal verbs like 'talk through' / 'go over'!",
  },
  {
    basicSentence: "It depends on you.",
    naturalSentence: "It's completely up to you!",
    alternativeSentence: "Whatever works best for you — I'm easy.",
    contextTag: "Making Plans",
    whyItWorks: "'It's up to you' is the exact idiomatic phrase native speakers use when giving someone choice.",
  },
  {
    basicSentence: "I am going to sleep now.",
    naturalSentence: "I'm going to call it a night.",
    alternativeSentence: "I think I'm gonna head to bed.",
    contextTag: "Evening Chat",
    whyItWorks: "'Call it a night' is a warm, friendly way to wrap up late-night study or gaming sessions.",
  },
  {
    basicSentence: "Thank you very much for helping me.",
    naturalSentence: "Thanks a ton — I really appreciate your help!",
    alternativeSentence: "Thank you so much, you really saved me there!",
    contextTag: "Gratitude",
    whyItWorks: "Adding 'I really appreciate...' makes your gratitude feel personal and genuine.",
  },
];

export interface PronunciationDrillItem {
  id: string;
  title: string;
  focusSound: string;
  ipa: string;
  category: "Clarity & Sounds" | "Word Stress" | "Natural Rhythm" | "Everyday Fluency";
  sentence: string;
  soundTips: Record<AccentTarget, string>;
}

export const PRONUNCIATION_DRILLS: PronunciationDrillItem[] = [
  {
    id: "th-clarity",
    title: "Crisp 'TH' Sounds (/θ/ & /ð/)",
    focusSound: "th (/θ/ vs /ð/)",
    ipa: "/aɪ θɔːt θruː ðə ˈθɪə.ri ðɪs ˈθɜːrz.deɪ/",
    category: "Clarity & Sounds",
    sentence: "I thought through the whole theory with them this Thursday.",
    soundTips: {
      "Neutral / International English":
        "Gently let the tip of your tongue touch just beneath your upper front teeth so air flows smoothly instead of stopping like a hard 'T' or 'D'.",
      "American English":
        "Keep a soft airflow on 'thought', 'through', and 'Thursday', and connect 'with them' smoothly by holding the tongue position once.",
      "British English":
        "Use a crisp unvoiced /θ/ in 'thought' and 'theory', with an open rounded vowel /ɔː/ in 'thought' and non-rhotic 'Thursday' (/ˈθɜːz.deɪ/).",
      "Indian English":
        "For high international clarity, distinguish aspirated 'th' from retroflex/dental stops by letting continuous air glide past your tongue tip on 'thought' and 'through'.",
    },
  },
  {
    id: "v-w-contrast",
    title: "Distinguishing 'V' and 'W' Clearly",
    focusSound: "/v/ vs /w/",
    ipa: "/wiː ˈvæl.juː ˈev.ri ˈver.i ˈwɜːr.ði ˈvjuː.pɔɪnt/",
    category: "Clarity & Sounds",
    sentence: "We value every very well-structured viewpoint in our weekly review.",
    soundTips: {
      "Neutral / International English":
        "For /v/ ('value', 'very', 'viewpoint'), lightly touch your upper teeth to your lower lip. For /w/ ('we', 'well', 'weekly'), round both lips forward without teeth touching!",
      "American English":
        "Buzz the lower lip gently on 'value' and 'review', then glide smoothly with rounded lips on 'we' and 'weekly'.",
      "British English":
        "Keep crisp lip-teeth friction on 'value' and 'viewpoint', with clean vowel contrast in 'well-structured'.",
      "Indian English":
        "Many Indian languages share one labiodental approximant /ʋ/ for both V and W — rounding your lips forward on 'We' and 'Weekly' makes both words instantly unmistakable!",
    },
  },
  {
    id: "word-stress-shifts",
    title: "Multi-Syllable Word Stress",
    focusSound: "Syllable Stress",
    ipa: "/dɪˈvel.əp.mənt · ˈkʌm.fɚ.tə.bəl · ˌɑːn.trə.prəˈnɜːr/",
    category: "Word Stress",
    sentence: "I feel comfortable discussing career development and photography opportunities.",
    soundTips: {
      "Neutral / International English":
        "Notice 'COM-fort-ble' (3 beats, not 4: com-for-ta-ble), 'de-VEL-op-ment' (stress 2nd syllable), and 'pho-TOG-ra-phy' (stress 2nd syllable!).",
      "American English":
        "Reduce unstressed vowels to a quick schwa /ə/: 'COMF-ter-bul' and 'pho-TAH-gruh-fee'.",
      "British English":
        "Stress 'COM-fuh-tuh-bul' on the first beat and 'fuh-TOG-ruh-fee' cleanly on the second beat.",
      "Indian English":
        "Placing primary pitch slightly higher on 'VEL' in development and 'TOG' in photography dramatically boosts clarity for listeners worldwide.",
    },
  },
  {
    id: "ed-past-endings",
    title: "Natural '-ed' Past Tense Endings",
    focusSound: "-ed (/t/, /d/, /ɪd/)",
    ipa: "/wɜːrkt · pleɪnd · dɪˈsaɪ.dɪd/",
    category: "Natural Rhythm",
    sentence: "Yesterday I worked late, finished my assignments, and decided to relax.",
    soundTips: {
      "Neutral / International English":
        "Only add an extra syllable '-id' after T or D ('de-ci-ded'). Say 'worked' as 'workt' (1 syllable) and 'finished' as 'finisht' (2 syllables, not fi-ni-shed).",
      "American English":
        "Link 'worked late' and 'finished my' cleanly without inserting an extra vowel inside '-ed'.",
      "British English":
        "Crisp /t/ at the end of 'worked' and 'finished', and soft /ɪd/ at the end of 'decided'.",
      "Indian English":
        "Avoid pronouncing silent 'e' in 'worked' or 'finished' — blending them into crisp /t/ makes your past-tense sentences flow much faster and smoother!",
    },
  },
  {
    id: "linking-natural-pace",
    title: "Connected Speech & Conversational Flow",
    focusSound: "Word Linking",
    ipa: "/aɪd lʌv tə ɡet ə ˈlɪt.əl ˈkɒf.i/",
    category: "Everyday Fluency",
    sentence: "My day was good, though I'm a little tired since I've just wrapped up my assignments.",
    soundTips: {
      "Neutral / International English":
        "Group words into meaningful chunks ('My day was good' | 'though I'm a little tired' | 'since I've just wrapped up my assignments') instead of pausing after every single word.",
      "American English":
        "Soften the double 't' in 'little' into a quick tap (/ˈlɪɾ.əl/) and link 'wrapped_up' as one smooth unit.",
      "British English":
        "Keep a crisp /t/ in 'little' and glide smoothly from 'wrapped' into 'up'.",
      "Indian English":
        "Use contractions ('I'm', 'I've') and pause briefly only at natural clause boundaries to showcase confident conversational rhythm.",
    },
  },
];

export const ACCENT_PROFILES: Record<
  AccentTarget,
  {
    badge: string;
    langCode: string;
    philosophy: string;
    keyFocusAreas: string[];
  }
> = {
  "Neutral / International English": {
    badge: "Global Intelligibility",
    langCode: "en-US",
    philosophy:
      "Clear, unhurried international English designed to be effortlessly understood by colleagues, interviewers, and friends anywhere in the world.",
    keyFocusAreas: [
      "Balanced speaking pace (125–155 words per minute)",
      "Clear syllable stress on key content words",
      "Crisp consonant endings (-ed, -s, th) without dropping word endings",
    ],
  },
  "American English": {
    badge: "General American (en-US)",
    langCode: "en-US",
    philosophy:
      "Focuses on rhotic 'R' coloring, smooth word linking, flap 'T' in words like 'better/little', and relaxed pitch melody.",
    keyFocusAreas: [
      "Pronouncing 'R' wherever it appears ('work', 'better', 'car')",
      "Softening intervocalic 'T' ('water', 'little') for natural flow",
      "Reducing unstressed vowels to schwa (/ə/) for melody",
    ],
  },
  "British English": {
    badge: "Modern British (en-GB)",
    langCode: "en-GB",
    philosophy:
      "Focuses on crisp consonant articulation, open vowels, and non-rhotic endings where 'R' is silent unless followed by a vowel.",
    keyFocusAreas: [
      "Crisp /t/ articulation and distinct long vowels ('path', 'thought', 'work')",
      "Dropping 'R' at syllable ends ('car', 'park', 'better')",
      "Expressive rising-falling intonation patterns",
    ],
  },
  "Indian English": {
    badge: "Clear & Confident Indian English (en-IN)",
    langCode: "en-IN",
    philosophy:
      "Your Indian English identity is valid and natural! We focus on crisp international intelligibility, confident pacing, word stress, and avoiding rush.",
    keyFocusAreas: [
      "Clear word stress on multi-syllable words ('de-VEL-op-ment', 'COM-fort-ble')",
      "Steady, unhurried pacing so syllables aren't rushed together",
      "Clear /v/ vs /w/ and smooth airflow on 'th' words",
    ],
  },
};

export function getTodayTopic(dateStr: string, favoriteTopics: string[] = []): DailyTopic {
  const numericSeed = dateStr
    .split("-")
    .reduce((acc, part) => acc * 31 + parseInt(part, 10), 7);
  if (favoriteTopics.length > 0 && numericSeed % 2 === 0) {
    const lowerFavs = favoriteTopics.map((t) => t.toLowerCase());
    const matched = DAILY_TOPICS.filter((topic) =>
      lowerFavs.some(
        (fav) =>
          topic.category.toLowerCase().includes(fav) ||
          topic.title.toLowerCase().includes(fav)
      )
    );
    if (matched.length > 0) {
      return matched[numericSeed % matched.length];
    }
  }
  return DAILY_TOPICS[Math.abs(numericSeed) % DAILY_TOPICS.length];
}
