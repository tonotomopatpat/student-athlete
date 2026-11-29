/**
 * Creates the Sideline needs-assessment Google Form in your Drive.
 *
 * How to run:
 * 1. Open https://script.google.com
 * 2. New project → delete the default code → paste this entire file
 * 3. Select function createNeedsAssessmentForm → Run
 * 4. Approve the Google permissions when asked
 * 5. Open View → Logs (or Executions) for the form URL
 *
 * Before distributing: edit college and sport choices to match your school.
 */
function createNeedsAssessmentForm() {
  var form = FormApp.create('Sideline — Student-Athlete Study Needs Survey');
  form.setDescription(
    'Needs assessment for a study planner designed for student-athletes.\n\n' +
    'This survey is for research. Your answers will be kept confidential under the ' +
    'Data Privacy Act of 2012 (RA 10173). Participation is voluntary. You may skip ' +
    'items you prefer not to answer. Completing this survey does not enroll you in a ' +
    'later pilot unless you separately consent to that study.\n\n' +
    'Estimated time: 10–15 minutes.'
  );
  form.setAllowResponseEdits(false);
  form.setCollectEmail(false);
  form.setLimitOneResponsePerUser(false);
  form.setProgressBar(true);
  form.setConfirmationMessage(
    'Thank you. Your answers will help design Sideline for real student-athlete schedules and study needs.'
  );

  form.addSectionHeaderItem()
    .setTitle('Consent and screening');

  form.addCheckboxItem()
    .setTitle('I have read the statement above and agree to participate.')
    .setChoiceValues(['I agree'])
    .setRequired(true);

  // Page breaks must exist before choices that use page navigation.
  // Every choice on a navigated question must include navigation (cannot mix plain + navigated).
  var screening = form.addMultipleChoiceItem()
    .setTitle('Are you a currently enrolled varsity / school athlete?')
    .setRequired(true);
  var partI = form.addPageBreakItem()
    .setTitle('Part I. Demographic profile');
  screening.setChoices([
    screening.createChoice('Yes', FormApp.PageNavigationType.CONTINUE),
    screening.createChoice('No', FormApp.PageNavigationType.SUBMIT)
  ]);

  form.addTextItem()
    .setTitle('Respondent code (assigned by the research team; leave blank if none)');

  form.addTextItem()
    .setTitle('Age')
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Sex')
    .setChoiceValues(['Male', 'Female', 'Prefer not to say'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Year level')
    .setChoiceValues(['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year or above'])
    .setRequired(true);

  form.addListItem()
    .setTitle('College / Department')
    .setChoiceValues([
      'REPLACE with college 1',
      'REPLACE with college 2',
      'REPLACE with college 3',
      'Other'
    ])
    .setRequired(true);

  form.addTextItem()
    .setTitle('Degree program / course')
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Current student status')
    .setChoiceValues(['Regular student', 'Irregular student'])
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle('What sport(s) do you currently participate in? (Check all that apply)')
    .setChoiceValues([
      'REPLACE with sport 1',
      'REPLACE with sport 2',
      'REPLACE with sport 3',
      'Other'
    ])
    .setRequired(true);

  form.addTextItem()
    .setTitle('If you chose Other for sport, please specify');

  form.addMultipleChoiceItem()
    .setTitle('Are you currently in season or off season?')
    .setChoiceValues(['In season', 'Off season'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Do you travel for competitions?')
    .setChoiceValues(['Yes', 'No', 'Sometimes'])
    .setRequired(true);

  form.addPageBreakItem()
    .setTitle('Part II. Academic information')
    .setHelpText(
      'If 2nd-semester enrollment or schedules are not available yet, answer for your current, typical, or upcoming semester.'
    );

  form.addTextItem()
    .setTitle('How many subjects are you currently enrolled in?')
    .setRequired(true);

  form.addTextItem()
    .setTitle('Total units this semester')
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('List your major subjects (format: course code – title). Example: IT 301 – Database Systems')
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('Which of your major subjects do you find most difficult? (Up to 3)')
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('For each difficult subject above, which topics are hardest?')
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('About how many hours per week do you study outside class?')
    .setChoiceValues([
      'Under 5 hours',
      '5–10 hours',
      '11–15 hours',
      '16–20 hours',
      'More than 20 hours'
    ])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('How would you describe your current academic workload?')
    .setChoiceValues(['Light', 'Moderate', 'Heavy', 'Very Heavy'])
    .setRequired(true);

  form.addPageBreakItem()
    .setTitle('Part III. Class and training schedule');

  form.addParagraphTextItem()
    .setTitle(
      'Free study times by day (even if you will upload a schedule). ' +
      'Example: Monday 7:00–9:00 PM; Tuesday none; Wednesday 6:00–8:00 AM and 8:00–10:00 PM …'
    )
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('How many days per week do you attend athletic training?')
    .setChoiceValues(['1–2 days', '3–4 days', '5–6 days', 'Every day'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('What time do you usually attend athletic training?')
    .setChoiceValues([
      'Early morning (before 8:00 AM)',
      'Morning',
      'Afternoon',
      'Evening',
      'Varies'
    ])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Typical training session length')
    .setChoiceValues(['Under 1 hour', '1–2 hours', '2–3 hours', 'More than 3 hours'])
    .setRequired(true);

  var overlap = form.addMultipleChoiceItem()
    .setTitle('Do your class and training schedules overlap?')
    .setRequired(true);

  var overlapFollowUp = form.addPageBreakItem()
    .setTitle('Schedule overlap details');

  form.addTextItem()
    .setTitle('About how many times per week do class and training overlap?');

  form.addCheckboxItem()
    .setTitle('When they overlap, what usually gets given up?')
    .setChoiceValues(['Class', 'Training', 'Study time', 'Other']);

  form.addTextItem()
    .setTitle('If Other, please specify');

  var partIV = form.addPageBreakItem()
    .setTitle('Part IV. Study habits');

  overlap.setChoices([
    overlap.createChoice('Yes', overlapFollowUp),
    overlap.createChoice('Sometimes', overlapFollowUp),
    overlap.createChoice('No', partIV)
  ]);

  form.addMultipleChoiceItem()
    .setTitle('Usual study time of day')
    .setChoiceValues(['Morning', 'Afternoon', 'Evening', 'Late night', 'Varies'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Preferred study session length')
    .setChoiceValues(['Under 30 minutes', '30–60 minutes', '1–2 hours', 'More than 2 hours'])
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle('Preferred study methods (check all that apply)')
    .setChoiceValues([
      'Reading notes / textbook',
      'Practice quizzes / drills',
      'Videos',
      'Summaries / flashcards',
      'Group study',
      'Other'
    ])
    .setRequired(true);

  form.addTextItem()
    .setTitle('If Other study method, please specify');

  form.addMultipleChoiceItem()
    .setTitle('Do you already use a planner or calendar for school and training?')
    .setChoiceValues(['Yes', 'No'])
    .setRequired(true);

  form.addPageBreakItem()
    .setTitle('Part V. Challenges')
    .setHelpText('1 = Strongly disagree · 2 = Disagree · 3 = Neutral · 4 = Agree · 5 = Strongly agree');

  form.addScaleItem()
    .setTitle('I am too tired to study after training.')
    .setBounds(1, 5)
    .setLabels('Strongly disagree', 'Strongly agree')
    .setRequired(true);

  form.addScaleItem()
    .setTitle('I miss lessons or quizzes because of competitions.')
    .setBounds(1, 5)
    .setLabels('Strongly disagree', 'Strongly agree')
    .setRequired(true);

  form.addScaleItem()
    .setTitle('I submit requirements late.')
    .setBounds(1, 5)
    .setLabels('Strongly disagree', 'Strongly agree')
    .setRequired(true);

  form.addScaleItem()
    .setTitle('I struggle to catch up on missed topics.')
    .setBounds(1, 5)
    .setLabels('Strongly disagree', 'Strongly agree')
    .setRequired(true);

  form.addScaleItem()
    .setTitle('I find it hard to plan my study time.')
    .setBounds(1, 5)
    .setLabels('Strongly disagree', 'Strongly agree')
    .setRequired(true);

  form.addPageBreakItem()
    .setTitle('Part VI. Technology and preferences');

  form.addMultipleChoiceItem()
    .setTitle('Main device for schoolwork')
    .setChoiceValues(['Phone', 'Laptop / desktop', 'Both'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('How reliable is your internet when you need to study?')
    .setChoiceValues(['Reliable', 'Sometimes unreliable', 'Often unreliable'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Would you be willing to use a study planner app made for student-athletes?')
    .setChoiceValues(['Yes', 'Maybe', 'No'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('How early before a study or training block would you want a reminder?')
    .setChoiceValues(['15 minutes', '30 minutes', '1 hour', '1 day'])
    .setRequired(true);

  form.addPageBreakItem()
    .setTitle('Part VII. Academic standing (optional)');

  form.addMultipleChoiceItem()
    .setTitle("Last semester's general weighted average (GWA), as a range")
    .setChoiceValues([
      '1.00–1.25',
      '1.26–1.50',
      '1.51–1.75',
      '1.76–2.00',
      '2.01–2.50',
      '2.51–3.00',
      'Below 3.00 / prefer not to say',
      'Not applicable (first semester)'
    ]);

  form.addMultipleChoiceItem()
    .setTitle('Did you fail or drop any subject in the last school year?')
    .setChoiceValues(['Yes', 'No', 'Prefer not to say']);

  form.addSectionHeaderItem()
    .setTitle('File uploads (optional)')
    .setHelpText(
      'Uploads are optional. In the form editor: Insert → File upload for class schedule and training schedule ' +
      '(JPEG, PNG, or PDF). File upload questions cannot be added by this script and require you to be on a ' +
      'Google Workspace account in some cases.'
    );

  var editUrl = form.getEditUrl();
  var publishedUrl = form.getPublishedUrl();
  Logger.log('Edit form: ' + editUrl);
  Logger.log('Share with respondents: ' + publishedUrl);
  return {
    editUrl: editUrl,
    publishedUrl: publishedUrl
  };
}
