import Avatar from "@/components/account/avatar";

const dateFormat = new Intl.DateTimeFormat("es", {
  dateStyle: "medium",
  timeStyle: "short",
});

type Comment = {
  id: string;
  body: string;
  createdAt: Date;
  author: { username: string; image: string | null };
};

export default function ProposalComments({
  comments,
}: {
  comments: Comment[];
}) {
  if (comments.length === 0)
    return (
      <p className="text-muted-foreground text-sm">Aún no hay comentarios.</p>
    );
  return (
    <ol className="flex flex-col gap-4">
      {comments.map((comment) => (
        <li key={comment.id} className="flex gap-3">
          <Avatar
            image={comment.author.image}
            username={comment.author.username}
          />
          <div className="min-w-0 flex-1">
            <p className="text-muted-foreground text-xs">
              <span className="text-foreground font-medium">
                @{comment.author.username}
              </span>{" "}
              · {dateFormat.format(comment.createdAt)}
            </p>
            <p className="text-sm break-words whitespace-pre-line">
              {comment.body}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
