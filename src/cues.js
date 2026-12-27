// Where every stretch of the page is, in scroll pixels. The film and the texts read the same marks.

export class Cues {
  constructor() {
    this.elements = new Map(
      [...document.querySelectorAll('[data-cue]')].map((element) => [element.dataset.cue, element]),
    );
    this.sections = [...document.querySelectorAll('main > section')].map((element) => ({
      id: element.id,
      grade: element.dataset.grade,
      top: 0,
      element,
    }));
    this.marks = new Map();
    this.measure();
  }

  measure() {
    this.view = window.innerHeight;
    this.elements.forEach((element, name) => {
      const box = element.getBoundingClientRect();
      this.marks.set(name, { top: box.top + window.scrollY, height: box.height });
    });
    this.sections.forEach((section) => {
      section.top = section.element.getBoundingClientRect().top + window.scrollY;
    });
    this.length = document.documentElement.scrollHeight - this.view;
  }

  /** Remembers a place by the two edges around it, so that `find` has it again in a window of another size. */
  remember(position) {
    const edges = [...this.marks.keys()].flatMap((name) => [() => this.top(name), () => this.bottom(name)]);
    let before = edges[0];
    let after = null;
    edges.forEach((edge) => {
      if (edge() <= position) before = edge() >= before() ? edge : before;
      else if (!after || edge() < after()) after = edge;
    });
    after ??= before;
    const part = (position - before()) / Math.max(1, after() - before());
    return { before, after, part };
  }

  find({ before, after, part }) {
    return before() + (after() - before()) * part;
  }

  /** The section in the middle of the screen. */
  section(position) {
    const middle = position + this.view * 0.5;
    return this.sections.findLast((section) => section.top <= middle) ?? this.sections[0];
  }

  /** Where a section begins and ends, seen from the playhead. */
  stretch(id) {
    const i = this.sections.findIndex((section) => section.id === id);
    const next = this.sections[i + 1];
    return { from: this.sections[i].top, to: next ? next.top : this.length };
  }

  top(name) {
    return this.marks.get(name).top;
  }

  /** Where the element of a cue ends. */
  bottom(name) {
    const { top, height } = this.marks.get(name);
    return top + height;
  }

  /** How far one can scroll while the text of a cue stands still. */
  span(name) {
    return Math.max(1, this.marks.get(name).height - this.view);
  }

  /** 0 is the moment the text comes to rest, 1 the moment it leaves. Before and after count in screens. */
  at(name, part) {
    const { top } = this.marks.get(name);
    const span = this.span(name);
    if (part < 0) return top + part * this.view;
    if (part > 1) return top + span + (part - 1) * this.view;
    return top + part * span;
  }
}
