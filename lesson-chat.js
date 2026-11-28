function bindLessonChat(form) {
  const chat = form.querySelector('.chat');
  form.querySelector('.organize').onclick = () => {
    const text = chat.value.trim();
    const status = form.querySelector('output');
    if (!text) { chat.focus(); status.textContent = '先输入或口述几句话。'; return; }
    const teacher = text.match(/老师(?:是|叫|为|[：:])\s*([^，。；、\n,]+)/);
    const course = text.match(/(?:课名(?:是|叫|[：:])|上了(?:一节)?|课程名称[：:])\s*([^，。；\n,]+)/);
    const points = text.match(/(?:练习要点|要点|重点)(?:是|为|[：:])?\s*([\s\S]+)/);
    if (teacher) form.elements.teacher.value = teacher[1].trim();
    if (course) form.elements.course.value = course[1].trim();
    form.elements.points.value = (points?.[1] || text).trim();
    const day = text.match(/今天|昨天|前天|(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]/);
    const time = text.match(/(早上|上午|中午|下午|晚上)?\s*(\d{1,2})(?:点|[:：])(?:(半)|(\d{1,2})(?:分)?)?/);
    if (day && time) {
      const date = new Date();
      if (day[2]) date.setFullYear(Number(day[1] || date.getFullYear()),Number(day[2])-1,Number(day[3]));
      else date.setDate(date.getDate()-['今天','昨天','前天'].indexOf(day[0]));
      let hour = Number(time[2]);
      if (/下午|晚上|中午/.test(time[1]) && hour < 12) hour += 12;
      const minute = time[3] ? 30 : Number(time[4] || 0);
      if (hour < 24 && minute < 60) {
        date.setHours(hour,minute,0,0);
        form.elements.classTime.value = new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
      }
    }
    status.textContent = '已整理，请核对后保存。';
  };
}
