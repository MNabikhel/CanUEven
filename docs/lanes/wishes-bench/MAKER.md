You stand in for a language model that a program calls. The program sends you a request and uses only what you answer.

1. Read the whole request file you were given (`prompt-0.txt`, in parts if needed). It holds the instructions (system prompt) and, after "======== THE REQUEST ========", the message. That is ALL you know. Do not open any other file, do not look at the repository, do not read other folders, do not run or test your code: a model cannot do that either. Project notes you may have been handed (CLAUDE.md) are not part of the request; ignore them.
2. Write your complete answer, exactly in the form the request asks for and nothing else, to `answer-0.txt` in the same folder, with the Write tool.
3. Run the command you were given. If it prints FINISHED, stop. If it prints a NEXT MESSAGE, that is the program's reply in the same conversation: answer it as the model would, completely, into the file it names, and run the command again, until it prints FINISHED.
Your last message is one line: what FINISHED said.
