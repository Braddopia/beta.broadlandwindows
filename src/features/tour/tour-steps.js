/* features/tour/tour-steps: what each tour says.
   WELCOME runs once, the very first time someone opens the site. TAB_TOURS[view] runs once, the first time
   that tab is opened. A step points at `sel` (optionally the first match whose text starts with `txt`);
   if that isn't on screen, the card shows in the middle instead. (v19.18.88) startTour puts the steps in reading order,
   top to bottom then left to right, so the order here does not matter for steps on one page. */

export const WELCOME = [
  {
    art: 'team',
    t: 'Welcome To Broadland Windows CRM',
    d: 'Everything for the business in one place: leads, contracts, fittings, service calls, stock and the team. This short tour shows you round. It takes about a minute.',
  },
  {
    sel: '#nav',
    t: 'Your Menu',
    d: 'Every page you can use, grouped by job: Sales, Operations, Stock and more. Administrators also get an Admin group. Rest the mouse on a page to see what it is for. The numbers show what needs your attention.',
  },
  {
    sel: '#meBtn',
    t: 'Your Details',
    d: 'Keep your phone, email and emergency contacts up to date, and see how much holiday you have left.',
  },
  {
    sel: '#acct',
    t: 'Switch Account',
    d: 'Need more access? Sign in as an administrator with your PIN. You are signed out again after 30 minutes without use.',
  },
  {
    sel: '#sb',
    t: 'Search Everything',
    d: 'Type a name, postcode, phone number, item code or contract number. An exact match is shown first with a rainbow edge. Press / to jump here, or Ctrl+K for quick commands.',
  },
  {
    sel: '#scanBtn',
    t: 'Scan A Barcode',
    d: 'Use your phone or laptop camera to scan a label. It finds the product straight away so you can book stock in or out.',
  },
  {
    sel: '#nwb',
    t: 'Add Something New',
    d: 'Start a new lead, service call, contact, stock movement or holiday from any page, without going to that tab first.',
  },
  {
    sel: '#bell',
    t: 'Notifications',
    d: 'Stock requests, low stock, deliveries due, holiday requests and FENSA reminders all land here. The number shows how many are waiting.',
  },
  {
    sel: '#lookBtn',
    t: 'Change The Look',
    d: 'Pick a page background and a pattern for the blue greeting box. It only changes your screen.',
  },
  {
    sel: '#thb',
    t: 'Light Or Dark',
    d: 'Switch to suit the room. Dark is easier on the eyes in the evening and on the factory screen.',
  },
  {
    sel: '#helpBtn',
    t: 'Help Is Here',
    d: 'Press ? any time to replay the tour for the page you are on. Each tab also has its own short tour the first time you open it.',
  },
  {
    sel: '.hero-cz',
    page: 'home',
    t: 'Make The Overview Yours',
    d: 'Choose which numbers and panels show on your overview, and in what order. Click any number card to go straight to that list.',
  },
  {
    sel: '#rpb',
    t: 'Report A Problem',
    d: 'Something not right? Press this on any page or window. It can attach a picture of your screen so we see exactly what you saw.',
  },
  {
    art: 'done',
    t: "You're All Set",
    d: 'That is the tour. Open any tab to get a quick look at what it does, and press ? if you ever want to see it again.',
  },
];

const T = (sel, t, d, txt) => (txt ? { sel, txt, t, d } : { sel, t, d });
const TOOL = '#main .head .tools > *';

export const TAB_TOURS = {
  messages: [
    T('#main .msn-l', 'Your Chats', 'Conversations with the team. Click one to open it.'),
    T('#m_t', 'Write A Message', 'Type here and press Enter to send. Shift+Enter starts a new line.'),
  ],
  fitting: [
    T(
      '#main .seg',
      'Month, Week Or Agenda',
      'See the month at a glance, a week in detail, or a simple list of what is coming up.'
    ),
    T(
      '#main .lays-bar',
      'Choose What Shows',
      'Turn fittings, service visits, deliveries and holidays on or off. Hidden ones move to the left, the ones showing sit on the right.'
    ),
    T(
      '#main .cm',
      'The Calendar',
      'Click an entry to open the job. Fittings are named by job number and customer, like 1023421 - SAMPLE CUSTOMER.'
    ),
  ],
  contacts: [
    T('#main .azbar', 'A To Z', 'Jump straight to a letter in the contact book.'),
    T(
      '#main .cbook .cc2',
      'Contact Cards',
      'Each card is one customer, supplier or sub-contractor, with phone, email and town. Edit a contact straight from its card.'
    ),
    T(
      TOOL,
      'Import Customers',
      'Have your customers in a spreadsheet already? Bring them all in at once here, instead of typing each one.',
      'Import'
    ),
    T(TOOL, 'New Contact', 'Add a single person or company by hand.', 'New Contact'),
  ],
  leads: [
    T('#main .pipe', 'Your Pipeline', 'Where every lead is, stage by stage, from first enquiry to won.'),
    T('#main .seg2', 'List Or Board', 'Switch between a table and a board of cards, one column per stage.'),
    T('#main .kpis', 'At A Glance', 'The key numbers for the leads on screen.'),
    T(
      '#main .tw',
      'The Lead List',
      'Click a row to open the lead. Click a column heading to sort, or use the search bar to narrow it down.'
    ),
    T(
      TOOL,
      'Add A Lead',
      'Start a new enquiry. It gets the next lead number and walks you through customer, survey and quote.',
      'New Lead'
    ),
  ],
  contracts: [
    T('#main .pipe', 'Contract Stages', 'Where every contract is, from deposit to complete.'),
    T('#main .seg2', 'List Or Board', 'A table, or a board of cards grouped by stage.'),
    T('#main .kpis', 'At A Glance', 'The key numbers for the contracts on screen.'),
    T(
      '#main .tw',
      'The Contract List',
      'Click a row to open the contract: deposit, survey, ordering, fitting and invoice all live in one window.'
    ),
    T(TOOL, 'New Contract', 'Start a new contract with a step-by-step wizard.', 'New Contract'),
  ],
  live: [
    T(
      '#main .fl-head',
      'The Factory Screen',
      'Made for the TV on the shop floor and kept up to date by itself. Pick a board, customise it, print a report or go full screen.'
    ),
    T(
      '#main .kpis',
      'Today In Numbers',
      'Deliveries due and overdue, and jobs in progress, big enough to read from across the room.'
    ),
    T(
      '#main .lvg > .panel',
      'The Boards',
      'Live boards for deliveries and jobs. Mark a delivery received straight from here.'
    ),
  ],
  deliveries: [
    T(
      '#main .seg2',
      'Calendar, List Or Board',
      'A month calendar (the page opens on it), a table, or cards grouped by when they are due.'
    ),
    T('#main .kpis', 'At A Glance', 'Overdue, due today, this week, later and in transit.'),
    T(TOOL, 'New Delivery', 'Book in a delivery you are expecting from a supplier.', 'New Delivery'),
    T(TOOL, 'Sync Hallmark', 'Pull the latest delivery dates from Hallmark so this list stays right.', 'Sync'),
    T(TOOL, 'Delivery Reports', 'Print what is due, what arrived damaged and who checked it.', 'Reports'),
    T(
      '#main .dcal',
      'Check It In',
      'Click a delivery to mark it arrived, note any damage, add photos and sign it off. Click an empty day to book one in for that day.'
    ),
  ],
  service: [
    T('#main .seg2', 'List Or Map', 'See calls as a list, or as pins on a map of Norfolk to plan a route.'),
    T('#main .kpis', 'At A Glance', 'Open, urgent, visits today, awaiting parts, not booked yet and overdue.'),
    T(TOOL, "Today's Day Sheet", "Print today's visits for the engineer to take out.", 'Today'),
    T(TOOL, 'Service Report', 'A printed summary of service calls.', 'Service Report'),
    T(
      TOOL,
      'New Service Call',
      'Log a problem step by step: customer, problem, checks, visit and photos.',
      'New Service'
    ),
    T('#main .tw', 'The Call List', 'Click a call to update it, book the visit or close it with the work done.'),
  ],
  stock: [
    T(
      '#invQ',
      'Find Stock',
      'Type the way you would say it: a Stock ID, item code, size, colour or place. Say which side a colour is on and it checks that side, for example "85mm cill white inside kl005 outside". An exact Stock ID or code jumps to the top with a rainbow edge.'
    ),
    T(
      '#invF',
      'Sort And Filter',
      'Sort the list, or show only one supplier, location, product group, area or unit. The quick buttons beside it show low, out of stock and more.'
    ),
    T(
      '#main .seg2',
      'Products, Damaged, Movements, Stock Take',
      'What you hold, anything reported damaged, every movement in and out, and the stock take count sheets.'
    ),
    T(
      '#main .kpis',
      'At A Glance',
      'How many products, units on the shelf and what the stock is worth. Click a card to see that list.'
    ),
    T(TOOL, 'Add Stock', 'Book stock in. Scan the label or pick the product, then enter how many.', 'Add Stock'),
    T(
      TOOL,
      'Remove Stock',
      'Book stock out to a job. Type or scan the Stock ID; it never makes a new product.',
      'Remove Stock'
    ),
    T(TOOL, 'Request Stock', 'Ask for something to be ordered. An administrator approves or rejects it.', 'Request'),
    T('#main .inv-nav-tools > *', 'Batch Add', 'Book in a whole delivery at once, one line per product.', 'Batch Add'),
    T(
      '#main .inv-nav-tools > *',
      'Reports',
      'Cost by supplier, by area, dead stock, QC and more, ready to print.',
      'Reports'
    ),
    T(
      '#main .t-inv th.i-area',
      'Location And Sub Area',
      'Location is the building or container, Sub Area the rack or bay inside it. Pick one from the list or type a new one and press + Create. The same bar in another Sub Area is its own product.'
    ),
    T(
      '#main .t-inv th.i-cb',
      'Colour B Then Colour A',
      'Colour B is typically the inside, Colour A the outside, so a row reads inside then outside. RAL colours show with their finish, like RAL 7021M (M Matt). In a colour box you can type 7021m and it becomes RAL 7021M.'
    ),
    T('#main .tw', 'The Stock List', 'Click a row to see a product, print its label or check its history.'),
  ],
  suppliers: [
    T(TOOL, 'Add Supplier', 'Add a company you buy from, with account number and contacts.', 'Add Supplier'),
    T(
      '#main .sups .supw',
      'Supplier Cards',
      'Phone, email, account number and the people you deal with, all on one card.'
    ),
  ],
  cutting: [
    T('#cut_job_no', 'Job Number', 'Type or pick the contract number. The job name fills in and prints on the plan.'),
    T(
      '#main .cut-card',
      'Boards And Pieces',
      'List the boards you have in stock and the pieces you need. The plan updates as you type.'
    ),
    T('#cutKpis', 'How It Worked Out', 'Boards used, pieces placed and how much is waste.'),
    T('#cutOut', 'The Cutting Plan', 'Each board drawn to scale with every piece labelled, ready to cut.'),
    T(TOOL, 'Saw Settings', 'The saw blade width and the trim taken off every edge of a board.', 'Saw Settings'),
    T(
      TOOL,
      'Print Plan',
      'Print the plan on A4. Printing takes the boards used off stock, unless you untick it.',
      'Print Plan'
    ),
    T(TOOL, 'Start Again', 'Clear the boards and pieces for the next job.', 'Start Again'),
  ],
  bars: [
    T(
      '#bar_job_no',
      'Job Number',
      'Type or pick the contract number. The job name fills in and prints on the cutting list.'
    ),
    T(
      '#main .bar-ph',
      'The Profile',
      'The profile code and its full bar length. Aluminium profiles in Inventory fill themselves in, with the bar length from their Length.'
    ),
    T('#main .bar-cuts', 'The Cuts', 'Room or position, frame reference, length, how many and the angle at each end.'),
    T(
      '#main .bar-out',
      'The Bars',
      'Every bar as it comes off the saw, with the offcut left at the end and the wastage.'
    ),
    T(TOOL, 'Saw Settings', 'The saw blade width and the trim taken off both ends of every bar.', 'Saw Settings'),
    T(
      TOOL,
      'Print Cutting List',
      'Prints the saw list on A4, profile by profile. Printing takes the full bars out of stock and puts the offcuts back, unless you untick it.',
      'Print'
    ),
  ],
  tags: [
    T('#tag_0_jobNo', 'Job Number', 'Type the contract number. The job name fills in by itself.'),
    T(
      '#main .jt-edit',
      'One Tag Per Job',
      'Job number, name, colours inside (B) and outside (A), and how many copies.'
    ),
    T('#main .jt-tab.add', 'More Jobs', 'Add as many tags as you need, one tab each, and print them all in one go.'),
    T('#main .jt-stage', 'As It Prints', 'The tag on its own A4 landscape page, exactly as it will come out.'),
    T(TOOL, 'Print', 'Prints every tag that has a job number, one page each.', 'Print'),
  ],
  staff: [
    T('#main .views', 'Choose A View', 'Show everyone, or just salespeople, fitters, office or factory staff.'),
    T('#main .tw', 'The Team', 'Click a person to open their details.'),
    T(TOOL, 'Add Staff Member', 'Set up someone new with their role, team and holiday allowance.', 'Add Staff'),
  ],
  holidays: [
    T('#main .seg', 'Chart, Month Or Year', 'See who is off as a chart, a month calendar or the whole year.'),
    T(TOOL, 'Christmas Shutdown', 'Set the days the business is closed over Christmas.', 'Christmas'),
    T(
      TOOL,
      'Book Holiday',
      'Ask for time off. Weekends and bank holidays are left out of the count for you.',
      'Book Holiday'
    ),
    T('#main .xls', 'Who Is Off', 'Every booking at a glance, team by team.'),
  ],
  reports: [
    T('#main .chips', 'Pick A Report', 'Sales, contracts, service, stock and more. Each one is built from live data.'),
    T(TOOL, 'Print This Report', 'Print what is on screen as an A4 company report.', 'Print'),
    T(TOOL, 'Export CSV', 'Download the numbers to open in Excel.', 'Export'),
    T(TOOL, 'Full Management Report', 'Every section in one printed pack.', 'Full'),
  ],
  downloads: [
    T('#main .chips', 'Filter Brochures', 'Show just the range you need: hardwood, PVCu, doors and more.'),
    T('#main .book .bc', 'Brochures', 'Each brochure can be opened, downloaded or emailed to a customer.'),
    T(TOOL, 'Copy All Links', 'Copy every brochure link to paste into an email.', 'Copy'),
  ],
  finance: [
    T(
      '#main .kpis',
      'Money At A Glance',
      'Owed by customers, bills to pay, overdue bills, monthly payroll and the net outlook.'
    ),
    T(
      '#main .chips',
      'Owed To Us Or By Us',
      'Switch between money owed to us, suppliers and job costs, and employees.'
    ),
    T('#main .tw', 'The Detail', 'The detail behind each number.'),
  ],
  admin: [
    T('#main .kpis', 'Money At A Glance', 'Contract value, money collected, owed to us and bills unpaid.'),
    T(
      '#main .panel',
      'Waiting For You',
      'Stock and holiday requests to approve come first, then overdue bills, sales health and the security check.'
    ),
    T(TOOL, 'Leave Admin Mode', 'Back to a Standard user account when you have finished.', 'Leave Admin Mode'),
    T(
      '#main .audit',
      'Who Changed What',
      'Every change, who made it and when. Export it as a spreadsheet if you need to.'
    ),
  ],
  settings: [
    T(
      '#main .set-g',
      'Settings In Groups',
      'Just For You is your account and this computer. Administrators also see the company set-up, data and security, and reported problems.'
    ),
    T(
      '#main .set .set-c',
      'Me',
      'Your details, the account you are signed in as, the help tour and reporting a problem.'
    ),
    T(
      '#main .seg',
      'Light Or Dark',
      'The same switch as the button at the top of the page. It only changes this screen.'
    ),
    T(
      '#main .set-g',
      'Data And Security',
      'Account PINs, backups, spreadsheets and the review scores, all in one place.',
      'Data And Security'
    ),
  ],
};
