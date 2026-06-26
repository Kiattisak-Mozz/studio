import { redirect } from "next/navigation";

export default function JobPage({ params }: { params: { jobId: string } }) {
  redirect(`/jobs/${params.jobId}/storyboard`);
}
