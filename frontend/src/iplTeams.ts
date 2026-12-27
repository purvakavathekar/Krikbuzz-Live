// Used by both the website and the server.
export type PlayerCategory = 'Batsmen' | 'Wicketkeepers' | 'All-rounders' | 'Bowlers';

export interface IPLTeam {
  id: string;
  shortName: string;
  name: string;
  captain: string;
  viceCaptain?: string;
  primaryColor: string;
  secondaryColor: string;
  venue: string;
  players: Record<PlayerCategory, string[]>;
}

export const IPL_TEAMS: IPLTeam[] = [
  {
    id: 'csk',
    shortName: 'CSK',
    name: 'Chennai Super Kings',
    captain: 'Ruturaj Gaikwad',
    primaryColor: '#facc15',
    secondaryColor: '#0a2a7a',
    venue: 'M. A. Chidambaram Stadium, Chennai',
    players: {
      Batsmen: ['Ruturaj Gaikwad', 'Dewald Brevis', 'Ayush Mhatre', 'Sarfaraz Khan'],
      Wicketkeepers: ['MS Dhoni', 'Sanju Samson', 'Urvil Patel', 'Kartik Sharma'],
      'All-rounders': ['Shivam Dube', 'Jamie Overton', 'Ramakrishna Ghosh', 'Prashant Veer', 'Matthew Short', 'Aman Khan', 'Zakary Foulkes'],
      Bowlers: ['Khaleel Ahmed', 'Noor Ahmad', 'Mukesh Choudhary', 'Nathan Ellis', 'Shreyas Gopal', 'Gurjapneet Singh', 'Akeal Hosein', 'Matt Henry', 'Rahul Chahar'],
    },
  },
  {
    id: 'mi',
    shortName: 'MI',
    name: 'Mumbai Indians',
    captain: 'Hardik Pandya',
    primaryColor: '#2f7bff',
    secondaryColor: '#0a2a7a',
    venue: 'Wankhede Stadium, Mumbai',
    players: {
      Batsmen: ['Rohit Sharma', 'Suryakumar Yadav', 'Tilak Varma', 'Sherfane Rutherford', 'Danish Malewar'],
      Wicketkeepers: ['Robin Minz', 'Ryan Rickelton', 'Quinton de Kock'],
      'All-rounders': ['Hardik Pandya', 'Naman Dhir', 'Mitchell Santner', 'Will Jacks', 'Corbin Bosch', 'Shardul Thakur', 'Raj Angad Bawa', 'Atharva Ankolekar', 'Mayank Rawat'],
      Bowlers: ['Jasprit Bumrah', 'Trent Boult', 'Deepak Chahar', 'Mayank Markande', 'Ashwani Kumar', 'Raghu Sharma', 'Mohammad Izhar', 'Allah Ghazanfar'],
    },
  },
  {
    id: 'rcb',
    shortName: 'RCB',
    name: 'Royal Challengers Bengaluru',
    captain: 'Rajat Patidar',
    primaryColor: '#e0202c',
    secondaryColor: '#111827',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    players: {
      Batsmen: ['Virat Kohli', 'Rajat Patidar', 'Devdutt Padikkal', 'Tim David'],
      Wicketkeepers: ['Phil Salt', 'Jitesh Sharma', 'Jordan Cox'],
      'All-rounders': ['Krunal Pandya', 'Swapnil Singh', 'Romario Shepherd', 'Jacob Bethell', 'Venkatesh Iyer'],
      Bowlers: ['Josh Hazlewood', 'Bhuvneshwar Kumar', 'Yash Dayal', 'Nuwan Thushara', 'Suyash Sharma', 'Rasikh Dar', 'Abhinandan Singh', 'Jacob Duffy'],
    },
  },
  {
    id: 'kkr',
    shortName: 'KKR',
    name: 'Kolkata Knight Riders',
    captain: 'Ajinkya Rahane',
    viceCaptain: 'Rinku Singh',
    primaryColor: '#7c3aed',
    secondaryColor: '#2e1065',
    venue: 'Eden Gardens, Kolkata',
    players: {
      Batsmen: ['Ajinkya Rahane', 'Rinku Singh', 'Angkrish Raghuvanshi', 'Manish Pandey', 'Finn Allen', 'Rahul Tripathi', 'Rovman Powell'],
      Wicketkeepers: ['Finn Allen', 'Tim Seifert'],
      'All-rounders': ['Cameron Green', 'Sunil Narine', 'Anukul Roy', 'Ramandeep Singh', 'Rachin Ravindra'],
      Bowlers: ['Harshit Rana', 'Varun Chakravarthy', 'Vaibhav Arora', 'Umran Malik', 'Matheesha Pathirana', 'Kartik Tyagi', 'Prashant Solanki'],
    },
  },
  {
    id: 'dc',
    shortName: 'DC',
    name: 'Delhi Capitals',
    captain: 'Axar Patel',
    primaryColor: '#2563eb',
    secondaryColor: '#1e3a8a',
    venue: 'Arun Jaitley Stadium, Delhi',
    players: {
      Batsmen: ['Karun Nair', 'Nitish Rana', 'Sameer Rizvi', 'David Miller', 'Ben Duckett', 'Pathum Nissanka', 'Sahil Parakh', 'Ashutosh Sharma'],
      Wicketkeepers: ['KL Rahul', 'Abishek Porel', 'Tristan Stubbs'],
      'All-rounders': ['Axar Patel', 'Ajay Mandal', 'Madhav Tiwari', 'Vipraj Nigam', 'Tripurana Vijay'],
      Bowlers: ['Mitchell Starc', 'Kuldeep Yadav', 'Mukesh Kumar', 'T. Natarajan', 'Dushmantha Chameera', 'Lungi Ngidi', 'Kyle Jamieson', 'Auqib Nabi Dar'],
    },
  },
  {
    id: 'gt',
    shortName: 'GT',
    name: 'Gujarat Titans',
    captain: 'Shubman Gill',
    primaryColor: '#0ea5e9',
    secondaryColor: '#0c4a6e',
    venue: 'Narendra Modi Stadium, Ahmedabad',
    players: {
      Batsmen: ['Shubman Gill', 'Sai Sudharsan', 'Jos Buttler', 'Glenn Phillips', 'Tom Banton', 'Shahrukh Khan'],
      Wicketkeepers: ['Jos Buttler', 'Kumar Kushagra', 'Anuj Rawat'],
      'All-rounders': ['Washington Sundar', 'Rahul Tewatia', 'Rashid Khan', 'Nishant Sindhu', 'Jason Holder'],
      Bowlers: ['Kagiso Rabada', 'Mohammed Siraj', 'Prasidh Krishna', 'Ishant Sharma', 'Gurnoor Singh Brar', 'Manav Suthar', 'R. Sai Kishore', 'Jayant Yadav', 'Ashok Sharma', 'Arshad Khan'],
    },
  },
  {
    id: 'pbks',
    shortName: 'PBKS',
    name: 'Punjab Kings',
    captain: 'Shreyas Iyer',
    primaryColor: '#dc2626',
    secondaryColor: '#7f1d1d',
    venue: 'PCA Stadium, Mullanpur',
    players: {
      Batsmen: ['Shreyas Iyer', 'Nehal Wadhera', 'Harnoor Pannu', 'Priyansh Arya', 'Shashank Singh', 'Pyla Avinash'],
      Wicketkeepers: ['Prabhsimran Singh', 'Vishnu Vinod'],
      'All-rounders': ['Marcus Stoinis', 'Marco Jansen', 'Azmatullah Omarzai', 'Harpreet Brar', 'Musheer Khan', 'Mitch Owen', 'Suryansh Shedge', 'Cooper Connolly'],
      Bowlers: ['Arshdeep Singh', 'Yuzvendra Chahal', 'Lockie Ferguson', 'Xavier Bartlett', 'Yash Thakur', 'Vyshak Vijaykumar', 'Ben Dwarshuis', 'Pravin Dubey', 'Vishal Nishad'],
    },
  },
  {
    id: 'rr',
    shortName: 'RR',
    name: 'Rajasthan Royals',
    captain: 'Riyan Parag',
    primaryColor: '#ec4899',
    secondaryColor: '#831843',
    venue: 'Sawai Mansingh Stadium, Jaipur',
    players: {
      Batsmen: ['Yashasvi Jaiswal', 'Vaibhav Suryavanshi', 'Shimron Hetmyer', 'Shubham Dubey'],
      Wicketkeepers: ['Dhruv Jurel', 'Donovan Ferreira', 'Lhuan-dre Pretorius', 'Ravi Singh'],
      'All-rounders': ['Riyan Parag', 'Ravindra Jadeja', 'Dasun Shanaka'],
      Bowlers: ['Jofra Archer', 'Nandre Burger', 'Sandeep Sharma', 'Ravi Bishnoi', 'Tushar Deshpande', 'Sushant Mishra', 'Vignesh Puthur', 'Kuldeep Sen', 'Adam Milne', 'Kwena Maphaka', 'Yudhvir Charak', 'Brijesh Sharma'],
    },
  },
  {
    id: 'srh',
    shortName: 'SRH',
    name: 'Sunrisers Hyderabad',
    captain: 'Pat Cummins',
    viceCaptain: 'Abhishek Sharma',
    primaryColor: '#f97316',
    secondaryColor: '#7c2d12',
    venue: 'Rajiv Gandhi International Stadium, Hyderabad',
    players: {
      Batsmen: ['Travis Head', 'Abhishek Sharma', 'Aniket Verma', 'Smaran Ravichandran'],
      Wicketkeepers: ['Ishan Kishan', 'Heinrich Klaasen', 'Salil Arora'],
      'All-rounders': ['Nitish Kumar Reddy', 'Liam Livingstone', 'Kamindu Mendis', 'Harshal Patel', 'Harsh Dubey', 'Brydon Carse', 'Jack Edwards'],
      Bowlers: ['Pat Cummins', 'Jaydev Unadkat', 'Eshan Malinga', 'Zeeshan Ansari', 'Shivam Mavi', 'Sakib Hussain', 'Onkar Tarmale', 'Amit Kumar', 'Praful Hinge', 'Shivang Kumar'],
    },
  },
  {
    id: 'lsg',
    shortName: 'LSG',
    name: 'Lucknow Super Giants',
    captain: 'Rishabh Pant',
    primaryColor: '#06b6d4',
    secondaryColor: '#164e63',
    venue: 'Ekana Stadium, Lucknow',
    players: {
      Batsmen: ['Himmat Singh', 'Akshat Raghuwanshi', 'Matthew Breetzke', 'Ayush Badoni', 'Abdul Samad'],
      Wicketkeepers: ['Rishabh Pant', 'Nicholas Pooran', 'Josh Inglis', 'Mukul Choudhary'],
      'All-rounders': ['Aiden Markram', 'Mitchell Marsh', 'Arshin Kulkarni', 'Shahbaz Ahmed'],
      Bowlers: ['Mayank Yadav', 'Avesh Khan', 'Mohsin Khan', 'Akash Singh', 'Anrich Nortje', 'Manimaran Siddharth', 'Digvesh Rathi', 'Prince Yadav', 'Naman Tiwari'],
    },
  },
];

/** Demo playing XI in batting order. The last five are the bowlers. */
export const PLAYING_XI: Record<string, string[]> = {
  CSK: ['Ruturaj Gaikwad', 'Sanju Samson', 'Ayush Mhatre', 'Shivam Dube', 'Dewald Brevis', 'MS Dhoni', 'Jamie Overton', 'Noor Ahmad', 'Khaleel Ahmed', 'Nathan Ellis', 'Matt Henry'],
  MI: ['Rohit Sharma', 'Quinton de Kock', 'Suryakumar Yadav', 'Tilak Varma', 'Hardik Pandya', 'Naman Dhir', 'Mitchell Santner', 'Shardul Thakur', 'Deepak Chahar', 'Trent Boult', 'Jasprit Bumrah'],
  RCB: ['Phil Salt', 'Virat Kohli', 'Devdutt Padikkal', 'Rajat Patidar', 'Tim David', 'Jitesh Sharma', 'Romario Shepherd', 'Krunal Pandya', 'Bhuvneshwar Kumar', 'Josh Hazlewood', 'Suyash Sharma'],
  KKR: ['Finn Allen', 'Ajinkya Rahane', 'Angkrish Raghuvanshi', 'Cameron Green', 'Rinku Singh', 'Ramandeep Singh', 'Sunil Narine', 'Harshit Rana', 'Vaibhav Arora', 'Varun Chakravarthy', 'Matheesha Pathirana'],
  DC: ['KL Rahul', 'Pathum Nissanka', 'Nitish Rana', 'Sameer Rizvi', 'Tristan Stubbs', 'Ashutosh Sharma', 'Axar Patel', 'Mitchell Starc', 'Kuldeep Yadav', 'T. Natarajan', 'Mukesh Kumar'],
  GT: ['Sai Sudharsan', 'Shubman Gill', 'Jos Buttler', 'Glenn Phillips', 'Shahrukh Khan', 'Rahul Tewatia', 'Washington Sundar', 'Rashid Khan', 'Kagiso Rabada', 'Mohammed Siraj', 'Prasidh Krishna'],
  PBKS: ['Priyansh Arya', 'Prabhsimran Singh', 'Shreyas Iyer', 'Nehal Wadhera', 'Shashank Singh', 'Marcus Stoinis', 'Marco Jansen', 'Harpreet Brar', 'Arshdeep Singh', 'Lockie Ferguson', 'Yuzvendra Chahal'],
  RR: ['Yashasvi Jaiswal', 'Vaibhav Suryavanshi', 'Dhruv Jurel', 'Riyan Parag', 'Shimron Hetmyer', 'Donovan Ferreira', 'Ravindra Jadeja', 'Jofra Archer', 'Ravi Bishnoi', 'Sandeep Sharma', 'Tushar Deshpande'],
  SRH: ['Travis Head', 'Abhishek Sharma', 'Ishan Kishan', 'Heinrich Klaasen', 'Nitish Kumar Reddy', 'Liam Livingstone', 'Harshal Patel', 'Pat Cummins', 'Jaydev Unadkat', 'Eshan Malinga', 'Zeeshan Ansari'],
  LSG: ['Mitchell Marsh', 'Aiden Markram', 'Nicholas Pooran', 'Rishabh Pant', 'Ayush Badoni', 'Abdul Samad', 'Shahbaz Ahmed', 'Mayank Yadav', 'Avesh Khan', 'Mohsin Khan', 'Digvesh Rathi'],
};

/** [team batting first, team batting second]. Change this to pick another match. */
export const MATCH_CODES = ['MI', 'CSK'];

export function getTeamByInnings(innings: number): IPLTeam {
  const code = MATCH_CODES[innings === 1 ? 0 : 1];
  const team = IPL_TEAMS.find((t) => t.shortName === code);
  if (!team) throw new Error(`Unknown team: ${code}`);
  return team;
}

export const MATCH_TEAMS = [1, 2].map((innings) => {
  const team = getTeamByInnings(innings);
  return { code: team.shortName, name: team.name, players: PLAYING_XI[team.shortName] };
});