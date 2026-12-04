import { Progress } from "../components/Progress";

export function Parsing({ fileName }: { fileName: string }) {
  return (
    <Progress
      title="Reading your resume"
      subtitle={fileName}
      steps={["Opening your PDF", "Finding your skills", "Reading your work history", "Checking projects and schooling"]}
      note="This usually takes 10 to 20 seconds."
    />
  );
}
