// Business rules chosen by Luyolo. Change them here.
export const GOAL = 500000            // revenue goal per financial year (rand)
export const SATURDAY_LIMIT = 2       // warn above this many Saturday shoots a month
export const CORPORATE_DAYS = 7       // flag corporate invoices unpaid after this many days
export const FY_START_MONTH = 3       // financial year starts 1 March

export const STAGES = ['Enquiry', 'Quoted', 'Deposit paid', 'Shot', 'Editing', 'Delivered', 'Paid in full']
export const SERVICES = ['Weddings', 'Corporate', 'Special Occasions', 'Studio Shoots', 'Real Estate']
export const CORPORATE_SERVICES = ['Corporate', 'Real Estate']
export const SOURCES = ['Instagram', 'Google', 'Slipperfields', 'Referral', 'Facebook', 'TikTok', 'Repeat client', 'Website', 'Other']
export const EXPENSE_CATEGORIES = ['Software and subscriptions', 'Internet, hosting and phone', 'Equipment and gear', 'Travel and fuel', 'Studio and rent', 'Marketing and ads', 'Props and styling', 'Food and catering', 'Team pay', 'Bank and card fees', 'Other']
export const PLATFORMS = ['Instagram', 'TikTok', 'Facebook']
export const SERVICE_COLOURS = { Weddings: '#E11D48', Corporate: '#4F46E5', 'Special Occasions': '#D97706', 'Studio Shoots': '#0F766E', 'Real Estate': '#475569' }
// Default start hour and length per service, for the calendar when a job has none.
export const SERVICE_DEFAULTS = { Weddings: [10, 8], Corporate: [9, 3], 'Special Occasions': [14, 2], 'Studio Shoots': [10, 1], 'Real Estate': [9, 2] }
