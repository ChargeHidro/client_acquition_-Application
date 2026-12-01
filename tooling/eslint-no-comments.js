const LINT_DIRECTIVE = /^\s*eslint-(disable|enable)/;

const noCommentsRule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      noComment: "Comments are not allowed. Express intent through clear names instead.",
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (LINT_DIRECTIVE.test(comment.value)) continue;
          context.report({ loc: comment.loc, messageId: "noComment" });
        }
      },
    };
  },
};

export const noCommentsPlugin = {
  rules: { "no-comments": noCommentsRule },
};
